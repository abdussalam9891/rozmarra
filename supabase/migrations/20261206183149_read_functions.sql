-- =============================================================================
-- Read-side views and aggregate functions.
-- All are SECURITY INVOKER: they run under the caller's RLS, so a user can
-- never aggregate over a space they are not a member of.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- item_last_price: latest known price per (space, item, unit).
-- bill_items.price_paise is a LINE total, so unit_price_paise = price / qty
-- is what the Add screen pre-fills (times the new qty).
-- -----------------------------------------------------------------------------
create view public.item_last_price
with (security_invoker = true) as
select distinct on (b.space_id, bi.item_id, bi.unit)
  b.space_id,
  bi.item_id,
  bi.unit,
  bi.qty,
  bi.price_paise,
  round(bi.price_paise / bi.qty)::bigint as unit_price_paise,
  b.spent_on,
  b.created_at
from public.bill_items bi
join public.bills b on b.id = bi.bill_id
where bi.price_paise is not null
  and b.deleted_at is null
order by b.space_id, bi.item_id, bi.unit, b.spent_on desc, b.created_at desc;

revoke all on public.item_last_price from anon, authenticated;
grant select on public.item_last_price to authenticated;

-- -----------------------------------------------------------------------------
-- space_categories: categories for the Add screen chips, most-used first
-- (last 90 IST days), then the default order.
-- -----------------------------------------------------------------------------
create function public.space_categories(p_space_id uuid)
returns table (
  id uuid, name text, emoji text, is_fixed boolean, sort_order int,
  is_custom boolean, use_count int
)
language sql stable security invoker set search_path = '' as $$
  select c.id, c.name, c.emoji, c.is_fixed, c.sort_order,
         c.space_id is not null as is_custom,
         count(b.id)::int as use_count
  from public.categories c
  left join public.bills b
    on b.category_id = c.id
   and b.space_id = p_space_id
   and b.deleted_at is null
   and b.spent_on >= (now() at time zone 'Asia/Kolkata')::date - 90
  where c.space_id is null or c.space_id = p_space_id
  group by c.id
  order by use_count desc, c.sort_order, c.name;
$$;

-- -----------------------------------------------------------------------------
-- space_items: item tiles for the Add screen, most-bought first, then starter order.
-- -----------------------------------------------------------------------------
create function public.space_items(p_space_id uuid)
returns table (
  id uuid, name text, emoji text, image_url text, default_unit text,
  category_id uuid, sort_order int, is_custom boolean, use_count int
)
language sql stable security invoker set search_path = '' as $$
  select i.id, i.name, i.emoji, i.image_url, i.default_unit,
         i.category_id, i.sort_order,
         i.space_id is not null as is_custom,
         coalesce(u.use_count, 0)::int as use_count
  from public.items i
  left join (
    select bi.item_id, count(*) as use_count
    from public.bill_items bi
    join public.bills b on b.id = bi.bill_id
    where b.space_id = p_space_id and b.deleted_at is null
    group by bi.item_id
  ) u on u.item_id = i.id
  where i.space_id is null or i.space_id = p_space_id
  order by coalesce(u.use_count, 0) desc, i.sort_order, i.name;
$$;

-- -----------------------------------------------------------------------------
-- get_month_insights(space, any date in the month) -> jsonb
-- One round trip for the whole Insights screen:
--   totals (all / fixed / variable / previous month), per-category current vs
--   previous month with itemised share, top repeated items, per-member totals,
--   and price-missing count. Ranking/percentages are trivial client math on these.
-- Excludes soft-deleted bills. price-missing bills count as ₹0 in sums.
-- -----------------------------------------------------------------------------
create function public.get_month_insights(p_space_id uuid, p_month date)
returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare
  v_start date := date_trunc('month', p_month)::date;
  v_end   date := (date_trunc('month', p_month) + interval '1 month')::date;
  v_prev  date := (date_trunc('month', p_month) - interval '1 month')::date;
  v_result jsonb;
begin
  if p_month is null then
    raise exception 'p_month is required' using errcode = '22023';
  end if;
  if not private.is_space_member(p_space_id) then
    raise exception 'Not a member of this space' using errcode = '42501';
  end if;

  with b as (
    select bl.id, bl.added_by, bl.category_id, bl.total_paise, bl.price_missing,
           bl.spent_on >= v_start as is_current,
           exists (select 1 from public.bill_items bi where bi.bill_id = bl.id) as is_itemised
    from public.bills bl
    where bl.space_id = p_space_id
      and bl.deleted_at is null
      and bl.spent_on >= v_prev
      and bl.spent_on < v_end
  ),
  cats as (
    select c.id as category_id, c.name, c.emoji, c.is_fixed, c.sort_order,
           (c.space_id is null and c.name = 'Other') as is_other,
           coalesce(sum(b.total_paise) filter (where b.is_current), 0)::bigint      as total_paise,
           coalesce(sum(b.total_paise) filter (where not b.is_current), 0)::bigint  as prev_total_paise,
           coalesce(sum(b.total_paise) filter (where b.is_current and b.is_itemised), 0)::bigint
                                                                                    as itemised_paise,
           (count(*) filter (where b.is_current))::int                              as bill_count
    from b
    join public.categories c on c.id = b.category_id
    group by c.id
  ),
  top_items as (
    select i.id as item_id, i.name, i.emoji, i.image_url,
           count(*)::int                             as times,
           sum(bi.qty)                               as qty,
           coalesce(sum(bi.price_paise), 0)::bigint  as total_paise
    from b
    join public.bill_items bi on bi.bill_id = b.id
    join public.items i on i.id = bi.item_id
    where b.is_current
    group by i.id
    order by times desc, total_paise desc
    limit 10
  ),
  members as (
    select m.user_id, m.display_name,
           coalesce(sum(b.total_paise), 0)::bigint as total_paise,
           count(b.id)::int                         as bill_count
    from public.space_members m
    left join b on b.added_by = m.user_id and b.is_current
    where m.space_id = p_space_id
    group by m.user_id, m.display_name
  )
  select jsonb_build_object(
    'month',               to_char(v_start, 'YYYY-MM'),
    'total_paise',         (select coalesce(sum(c.total_paise), 0)::bigint from cats c),
    'prev_total_paise',    (select coalesce(sum(c.prev_total_paise), 0)::bigint from cats c),
    'fixed_paise',         (select coalesce(sum(c.total_paise) filter (where c.is_fixed), 0)::bigint from cats c),
    'variable_paise',      (select coalesce(sum(c.total_paise) filter (where not c.is_fixed), 0)::bigint from cats c),
    'bill_count',          (select count(*)::int from b where b.is_current),
    'price_missing_count', (select count(*)::int from b where b.is_current and b.price_missing),
    'categories', coalesce((
        select jsonb_agg(to_jsonb(c) order by c.total_paise desc, c.sort_order)
        from cats c where c.total_paise > 0 or c.prev_total_paise > 0 or c.bill_count > 0
      ), '[]'::jsonb),
    'top_items', coalesce((
        select jsonb_agg(to_jsonb(t) order by t.times desc, t.total_paise desc)
        from top_items t
      ), '[]'::jsonb),
    'members', coalesce((
        select jsonb_agg(to_jsonb(m) order by m.total_paise desc, m.display_name)
        from members m
      ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.space_categories(uuid) from public, anon;
revoke all on function public.space_items(uuid) from public, anon;
revoke all on function public.get_month_insights(uuid, date) from public, anon;
grant execute on function public.space_categories(uuid) to authenticated;
grant execute on function public.space_items(uuid) to authenticated;
grant execute on function public.get_month_insights(uuid, date) to authenticated;
