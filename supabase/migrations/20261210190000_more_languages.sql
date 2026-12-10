-- =============================================================================
-- Hindi.
--   * push_subscriptions.lang accepts Hindi, so reminders arrive in it.
--   * space_search() gets p_names: built-in categories and items are stored under
--     one name ("Milk packet"), so the app passes the stored names whose
--     translation matches what was typed ("दूध").
-- =============================================================================

alter table public.push_subscriptions drop constraint push_subscriptions_lang_check;
alter table public.push_subscriptions add constraint push_subscriptions_lang_check
  check (lang in ('hinglish', 'english', 'hindi'));

drop function public.space_search(uuid, text);

/**
 * space_search(space, query, names?) -> same jsonb shape as space_history.
 * names: exact stored names of built-in (space_id null) categories and items
 * that should match too. SECURITY INVOKER: RLS applies.
 */
create function public.space_search(p_space_id uuid, p_query text, p_names text[] default '{}') returns jsonb
language sql stable security invoker set search_path = '' as $$
  with q as (
    select '%' || replace(replace(replace(btrim(left(coalesce(p_query, ''), 60)),
             '\', '\\'), '%', '\%'), '_', '\_') || '%' as pat
  ),
  me as (
    select (select auth.uid()) as uid, private.is_space_owner(p_space_id) as is_owner
  ),
  hits as (
    select b.*
    from public.bills b
    join public.categories c on c.id = b.category_id, q
    where b.space_id = p_space_id
      and b.deleted_at is null
      and char_length(q.pat) > 3
      and (b.note ilike q.pat
           or c.name ilike q.pat
           or (c.space_id is null and c.name = any(p_names))
           or exists (select 1 from public.bill_items bi join public.items i on i.id = bi.item_id
                      where bi.bill_id = b.id
                        and (i.name ilike q.pat or (i.space_id is null and i.name = any(p_names)))))
    order by b.spent_on desc, b.created_at desc
    limit 100
  ),
  bill_items_json as (
    select bi.bill_id,
           jsonb_agg(jsonb_build_object(
             'item_id', i.id, 'name', i.name, 'emoji', i.emoji, 'image_url', i.image_url,
             'qty', bi.qty, 'unit', bi.unit, 'price_paise', bi.price_paise
           ) order by bi.created_at, bi.id) as items
    from public.bill_items bi
    join hits h on h.id = bi.bill_id
    join public.items i on i.id = bi.item_id
    group by bi.bill_id
  ),
  bill_rows as (
    select h.spent_on, h.created_at, h.total_paise,
           jsonb_build_object(
             'id', h.id, 'spent_on', h.spent_on, 'created_at', h.created_at,
             'total_paise', h.total_paise, 'payment_mode', h.payment_mode, 'note', h.note,
             'category_id', h.category_id, 'category_name', c.name, 'category_emoji', c.emoji,
             'added_by', h.added_by, 'added_by_name', m.display_name,
             'can_edit', (h.added_by = me.uid or me.is_owner),
             'items', coalesce(bij.items, '[]'::jsonb)
           ) as bill
    from hits h
    cross join me
    join public.categories c on c.id = h.category_id
    left join public.space_members m on m.space_id = h.space_id and m.user_id = h.added_by
    left join bill_items_json bij on bij.bill_id = h.id
  ),
  days as (
    select spent_on as day,
           coalesce(sum(total_paise), 0)::bigint as total_paise,
           count(*)::int as bill_count,
           count(*) filter (where total_paise is null)::int as price_missing_count,
           jsonb_agg(bill order by created_at desc) as bills
    from bill_rows group by spent_on
  )
  select jsonb_build_object(
    'month_total_paise', (select coalesce(sum(total_paise), 0)::bigint from hits),
    'categories', '[]'::jsonb,
    'days', coalesce((select jsonb_agg(jsonb_build_object(
               'day', day, 'total_paise', total_paise, 'bill_count', bill_count,
               'price_missing_count', price_missing_count, 'bills', bills) order by day desc)
             from days), '[]'::jsonb)
  );
$$;
revoke all on function public.space_search(uuid, text, text[]) from public, anon;
grant execute on function public.space_search(uuid, text, text[]) to authenticated;
