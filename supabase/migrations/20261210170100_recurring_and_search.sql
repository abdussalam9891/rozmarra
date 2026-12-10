-- =============================================================================
-- Recurring bills and search (audit: features).
--
-- recurring_bills: rent, EMI, fees, internet... added automatically each month
--   on day_of_month (1-28). post_due_recurring(space) creates any that are due,
--   at most once per month per rule (unique bills(recurring_id, spent_on)).
--   The app calls it once a day per phone; anyone in the family can trigger it,
--   and the bill is credited to whoever set the rule up.
-- space_search(space, query): bills of all time matching a note, a category or
--   an item name, newest first, max 100, in the same shape as space_history.
-- =============================================================================

create table public.recurring_bills (
  id           uuid primary key default gen_random_uuid(),
  space_id     uuid not null references public.spaces (id) on delete cascade,
  category_id  uuid not null references public.categories (id) on delete cascade,
  total_paise  bigint not null check (total_paise between 1 and 10000000000),
  payment_mode text not null default 'upi' check (payment_mode in ('cash', 'upi', 'card', 'other')),
  note         text check (note is null or char_length(note) <= 200),
  day_of_month int not null check (day_of_month between 1 and 28),
  starts_on    date not null default ((now() at time zone 'Asia/Kolkata')::date),
  created_by   uuid default auth.uid() references auth.users (id) on delete set null,
  created_at   timestamptz not null default now()
);
create index recurring_bills_space_idx on public.recurring_bills (space_id);

alter table public.bills
  add column recurring_id uuid references public.recurring_bills (id) on delete set null;
create unique index bills_recurring_once_idx
  on public.bills (recurring_id, spent_on) where recurring_id is not null;

-- Category must be global or from the same space.
create function private.recurring_before_write() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.categories c
                 where c.id = new.category_id and (c.space_id is null or c.space_id = new.space_id)) then
    raise exception 'Category does not belong to this space' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function private.recurring_before_write() from public;
create trigger recurring_before_write
  before insert or update on public.recurring_bills
  for each row execute function private.recurring_before_write();

alter table public.recurring_bills enable row level security;
revoke all on public.recurring_bills from anon, authenticated;
grant select on public.recurring_bills to authenticated;
grant insert (space_id, category_id, total_paise, payment_mode, note, day_of_month)
  on public.recurring_bills to authenticated;
grant update (category_id, total_paise, payment_mode, note, day_of_month)
  on public.recurring_bills to authenticated;
grant delete on public.recurring_bills to authenticated;

create policy "members read recurring" on public.recurring_bills
  for select to authenticated using (private.is_space_member(space_id));
create policy "members add recurring" on public.recurring_bills
  for insert to authenticated
  with check (private.is_space_member(space_id) and created_by = (select auth.uid()));
create policy "creator or owner edits recurring" on public.recurring_bills
  for update to authenticated
  using (private.is_space_member(space_id)
         and (created_by = (select auth.uid()) or private.is_space_owner(space_id)))
  with check (private.is_space_member(space_id));
create policy "creator or owner deletes recurring" on public.recurring_bills
  for delete to authenticated
  using (private.is_space_member(space_id)
         and (created_by = (select auth.uid()) or private.is_space_owner(space_id)));

/**
 * post_due_recurring(space) -> number of bills created.
 * For each rule, every month from starts_on up to today whose day has come
 * gets one bill (catches up after a gap). Idempotent.
 */
create function public.post_due_recurring(p_space_id uuid) returns int
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_count int := 0;
  r       record;
  v_month date;
  v_day   date;
  v_rows  int;
begin
  if auth.uid() is null then
    raise exception 'Login required' using errcode = '42501';
  end if;
  if not private.is_space_member(p_space_id) then
    raise exception 'Not a member of this space' using errcode = '42501';
  end if;

  for r in select * from public.recurring_bills rb where rb.space_id = p_space_id loop
    v_month := date_trunc('month', r.starts_on)::date;
    while v_month <= v_today loop
      v_day := v_month + (r.day_of_month - 1);
      if v_day >= r.starts_on and v_day <= v_today then
        insert into public.bills (space_id, added_by, spent_on, total_paise, category_id,
                                  payment_mode, note, recurring_id)
        values (r.space_id, r.created_by, v_day, r.total_paise, r.category_id,
                r.payment_mode, r.note, r.id)
        on conflict (recurring_id, spent_on) where recurring_id is not null do nothing;
        get diagnostics v_rows = row_count;
        v_count := v_count + v_rows;
      end if;
      v_month := (v_month + interval '1 month')::date;
    end loop;
  end loop;
  return v_count;
end;
$$;
revoke all on function public.post_due_recurring(uuid) from public, anon;
grant execute on function public.post_due_recurring(uuid) to authenticated;

/**
 * space_search(space, query) -> same jsonb shape as space_history.
 * SECURITY INVOKER: RLS applies.
 */
create function public.space_search(p_space_id uuid, p_query text) returns jsonb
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
           or exists (select 1 from public.bill_items bi join public.items i on i.id = bi.item_id
                      where bi.bill_id = b.id and i.name ilike q.pat))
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
revoke all on function public.space_search(uuid, text) from public, anon;
grant execute on function public.space_search(uuid, text) to authenticated;
