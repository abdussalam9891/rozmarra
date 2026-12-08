-- =============================================================================
-- space_history(space, any date in the month, member?, category?) -> jsonb
-- One round trip for the History screen: the month's bills grouped by IST day
-- (spent_on is already an IST date), newest first, with day totals computed
-- here rather than on the client. Excludes soft-deleted bills.
--
-- SECURITY INVOKER: RLS applies, so a non-member gets an empty feed.
--
-- Shape:
-- {
--   "month_total_paise": 12345,
--   "categories": [{ "id", "name", "emoji" }],   -- used this month (ignores filters), for filter chips
--   "days": [{
--     "day": "2026-12-08", "total_paise": 34000, "bill_count": 3, "price_missing_count": 0,
--     "bills": [{
--       "id", "spent_on", "created_at", "total_paise" (null = price missing),
--       "payment_mode", "note", "category_id", "category_name", "category_emoji",
--       "added_by", "added_by_name", "can_edit",
--       "items": [{ "item_id", "name", "emoji", "image_url", "qty", "unit", "price_paise" }]
--     }]
--   }]
-- }
-- =============================================================================
create function public.space_history(
  p_space_id uuid,
  p_month    date,
  p_member   uuid default null,
  p_category uuid default null
) returns jsonb
language sql stable security invoker set search_path = '' as $$
  with bounds as (
    select date_trunc('month', p_month)::date as start_day,
           (date_trunc('month', p_month) + interval '1 month')::date as end_day
  ),
  me as (
    select (select auth.uid()) as uid,
           private.is_space_owner(p_space_id) as is_owner
  ),
  month_bills as (
    select b.*
    from public.bills b, bounds
    where b.space_id = p_space_id
      and b.deleted_at is null
      and b.spent_on >= bounds.start_day
      and b.spent_on <  bounds.end_day
  ),
  filtered as (
    select b.*
    from month_bills b
    where (p_member   is null or b.added_by    = p_member)
      and (p_category is null or b.category_id = p_category)
  ),
  bill_items_json as (
    select bi.bill_id,
           jsonb_agg(
             jsonb_build_object(
               'item_id', i.id, 'name', i.name, 'emoji', i.emoji, 'image_url', i.image_url,
               'qty', bi.qty, 'unit', bi.unit, 'price_paise', bi.price_paise
             ) order by bi.created_at, bi.id
           ) as items
    from public.bill_items bi
    join filtered f on f.id = bi.bill_id
    join public.items i on i.id = bi.item_id
    group by bi.bill_id
  ),
  bill_rows as (
    select f.spent_on, f.created_at, f.total_paise,
           jsonb_build_object(
             'id', f.id,
             'spent_on', f.spent_on,
             'created_at', f.created_at,
             'total_paise', f.total_paise,
             'payment_mode', f.payment_mode,
             'note', f.note,
             'category_id', f.category_id,
             'category_name', c.name,
             'category_emoji', c.emoji,
             'added_by', f.added_by,
             'added_by_name', m.display_name,
             'can_edit', (f.added_by = me.uid or me.is_owner),
             'items', coalesce(bij.items, '[]'::jsonb)
           ) as bill
    from filtered f
    cross join me
    join public.categories c on c.id = f.category_id
    left join public.space_members m on m.space_id = f.space_id and m.user_id = f.added_by
    left join bill_items_json bij on bij.bill_id = f.id
  ),
  days as (
    select spent_on as day,
           coalesce(sum(total_paise), 0)::bigint as total_paise,
           count(*)::int as bill_count,
           count(*) filter (where total_paise is null)::int as price_missing_count,
           jsonb_agg(bill order by created_at desc) as bills
    from bill_rows
    group by spent_on
  )
  select jsonb_build_object(
    'month_total_paise', (select coalesce(sum(total_paise), 0)::bigint from filtered),
    'categories', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'emoji', c.emoji)
                       order by c.sort_order, c.name)
      from public.categories c
      where c.id in (select category_id from month_bills)
    ), '[]'::jsonb),
    'days', coalesce((
      select jsonb_agg(
               jsonb_build_object(
                 'day', day, 'total_paise', total_paise, 'bill_count', bill_count,
                 'price_missing_count', price_missing_count, 'bills', bills
               ) order by day desc
             )
      from days
    ), '[]'::jsonb)
  );
$$;

revoke all on function public.space_history(uuid, date, uuid, uuid) from public, anon;
grant execute on function public.space_history(uuid, date, uuid, uuid) to authenticated;
