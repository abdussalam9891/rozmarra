-- Insights compares like for like. For the current month, last month counts only
-- its same days (Dec 13 -> Nov 1-13), for the total and for each category; when
-- last month is that short (Mar 30 -> all of Feb) and for past months, all of it.
-- New key: compare_days, the number of days compared (null = whole months).
-- "Today" is the IST date, as everywhere. Same signature, so callers are unchanged.
-- lib/dates.ts compareWindow() is the same rule for the demo.

create or replace function public.get_month_insights(p_space_id uuid, p_month date)
returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare
  v_start date := date_trunc('month', p_month)::date;
  v_end   date := (date_trunc('month', p_month) + interval '1 month')::date;
  v_prev  date := (date_trunc('month', p_month) - interval '1 month')::date;
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_day   int  := extract(day from v_today)::int;
  -- Last month counts up to here (exclusive): the same days for the current
  -- month, all of it when it is that short (Mar 30 -> all of Feb) or for a past month.
  v_prev_end date;
  v_result jsonb;
begin
  if p_month is null then
    raise exception 'p_month is required' using errcode = '22023';
  end if;
  if not private.is_space_member(p_space_id) then
    raise exception 'Not a member of this space' using errcode = '42501';
  end if;
  v_prev_end := case
    when date_trunc('month', v_today)::date = v_start and v_day < extract(day from v_start - 1)::int
      then v_prev + v_day
    else v_start
  end;

  with b as (
    select bl.id, bl.added_by, bl.category_id, bl.total_paise, bl.price_missing,
           bl.spent_on >= v_start as is_current,
           exists (select 1 from public.bill_items bi where bi.bill_id = bl.id) as is_itemised
    from public.bills bl
    where bl.space_id = p_space_id
      and bl.deleted_at is null
      and bl.spent_on >= v_prev
      and bl.spent_on < v_end
      and (bl.spent_on >= v_start or bl.spent_on < v_prev_end)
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
    'compare_days',        case when v_prev_end < v_start then v_day end,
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
