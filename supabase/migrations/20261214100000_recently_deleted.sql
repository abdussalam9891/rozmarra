-- =============================================================================
-- Recently deleted, and the 30-day purge.
--   * space_deleted_bills(space): the space's bills deleted in the last 30
--     days, newest deletion first. SECURITY INVOKER: RLS decides who sees them
--     (members of that space only). "Wapas laao" is the existing restore
--     (deleted_at = null) under the existing "adder or owner edits bills" policy.
--   * purge_deleted_bills(limit): hard-deletes bills soft-deleted more than 30
--     days ago (their bill_items go with them, on delete cascade), at most
--     `limit` per call. The daily cron calls it in a loop. service_role only.
--   * recurring_bills.posted_through: the last month a rule has been handled.
--     post_due_recurring used to know "this month already got its bill" only by
--     finding that bill, deleted or not. Once a deleted auto bill is purged it
--     would have posted that month again (e.g. a deleted rent bill coming back).
--     Months up to posted_through are now never posted again.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Indexes: both only cover deleted rows, so they stay small.
-- -----------------------------------------------------------------------------
create index bills_space_deleted_idx on public.bills (space_id, deleted_at desc)
  where deleted_at is not null;
create index bills_deleted_at_idx on public.bills (deleted_at)
  where deleted_at is not null;

-- -----------------------------------------------------------------------------
-- recurring_bills.posted_through (first day of the month). Not in any column
-- grant: only post_due_recurring (SECURITY DEFINER) writes it.
-- -----------------------------------------------------------------------------
alter table public.recurring_bills add column posted_through date
  check (posted_through is null or extract(day from posted_through) = 1);
comment on column public.recurring_bills.posted_through is
  'Last month (its 1st) this rule has been posted for. post_due_recurring never posts it or earlier months again, even after the bill is deleted and purged.';

-- Every month up to a rule's latest bill has been handled already (catch-up
-- posts months in order, and bills were never hard-deleted before this).
update public.recurring_bills r
   set posted_through = last.month
  from (select b.recurring_id, max(date_trunc('month', b.spent_on::timestamp))::date as month
          from public.bills b
         where b.recurring_id is not null
         group by b.recurring_id) last
 where last.recurring_id = r.id;

/**
 * post_due_recurring(space) -> number of bills created.
 * For each rule, every month after posted_through, from starts_on up to today,
 * whose day has come gets one bill (catches up after a gap), unless that month
 * already has a bill from this rule, whatever its date, deleted or not.
 * Each month handled moves posted_through on. Idempotent.
 */
create or replace function public.post_due_recurring(p_space_id uuid) returns int
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_count int := 0;
  r       record;
  v_month date;
  v_day   date;
  v_done  date;
  v_rows  int;
begin
  if auth.uid() is null then
    raise exception 'Login required' using errcode = '42501';
  end if;
  if not private.is_space_member(p_space_id) then
    raise exception 'Not a member of this space' using errcode = '42501';
  end if;

  for r in select * from public.recurring_bills rb where rb.space_id = p_space_id loop
    -- greatest() skips a null posted_through (rule never posted yet).
    v_month := greatest(date_trunc('month', r.starts_on::timestamp)::date,
                        (r.posted_through + interval '1 month')::date);
    v_done := null;
    while v_month <= v_today loop
      v_day := v_month + (r.day_of_month - 1);
      if v_day >= r.starts_on and v_day <= v_today then
        if not exists (select 1 from public.bills b
                       where b.recurring_id = r.id
                         and date_trunc('month', b.spent_on::timestamp) = v_month::timestamp) then
          insert into public.bills (space_id, added_by, spent_on, total_paise, category_id,
                                    payment_mode, note, recurring_id)
          values (r.space_id, r.created_by, v_day, r.total_paise, r.category_id,
                  r.payment_mode, r.note, r.id)
          on conflict do nothing; -- two phones running at once: the index decides
          get diagnostics v_rows = row_count;
          v_count := v_count + v_rows;
        end if;
        v_done := v_month;
      end if;
      v_month := (v_month + interval '1 month')::date;
    end loop;

    if v_done is not null then
      update public.recurring_bills rb
         set posted_through = greatest(rb.posted_through, v_done)
       where rb.id = r.id
         and rb.posted_through is distinct from greatest(rb.posted_through, v_done);
    end if;
  end loop;
  return v_count;
end;
$$;

/**
 * space_deleted_bills(space) -> the bills deleted in the last 30 days, newest
 * deletion first (max 200). SECURITY INVOKER: RLS on bills, bill_items and
 * space_members applies, so only members of the space get any rows.
 * can_restore: the adder or the home's owner (same rule as edit and Undo).
 */
create function public.space_deleted_bills(p_space_id uuid)
returns table (
  id             uuid,
  spent_on       date,
  deleted_at     timestamptz,
  total_paise    bigint,
  note           text,
  category_name  text,
  category_emoji text,
  added_by_name  text,
  item_names     text[],
  can_restore    boolean
)
language sql stable security invoker set search_path = '' as $$
  select b.id, b.spent_on, b.deleted_at, b.total_paise, b.note,
         c.name, c.emoji, m.display_name,
         array(select i.name
                 from public.bill_items bi
                 join public.items i on i.id = bi.item_id
                where bi.bill_id = b.id
                order by bi.created_at, bi.id),
         (coalesce(b.added_by = (select auth.uid()), false) or private.is_space_owner(b.space_id))
  from public.bills b
  join public.categories c on c.id = b.category_id
  left join public.space_members m on m.space_id = b.space_id and m.user_id = b.added_by
  where b.space_id = p_space_id
    and b.deleted_at is not null
    and b.deleted_at > now() - interval '30 days'
  order by b.deleted_at desc, b.id
  limit 200;
$$;
revoke all on function public.space_deleted_bills(uuid) from public, anon;
grant execute on function public.space_deleted_bills(uuid) to authenticated;

/**
 * purge_deleted_bills(limit) -> number of bills removed for good.
 * Bills soft-deleted more than 30 days ago, oldest first, at most p_limit
 * (1-5000) per call; call again until it returns less than p_limit.
 * Only the server's daily cron (service_role) may run it.
 */
create function public.purge_deleted_bills(p_limit int default 500) returns int
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_rows int;
begin
  if p_limit is null or p_limit not between 1 and 5000 then
    raise exception 'p_limit must be between 1 and 5000' using errcode = '22023';
  end if;

  delete from public.bills b
   where b.id in (select d.id
                    from public.bills d
                   where d.deleted_at < now() - interval '30 days'
                   order by d.deleted_at
                   limit p_limit
                   for update skip locked);
  get diagnostics v_rows = row_count;
  return v_rows;
end;
$$;
revoke all on function public.purge_deleted_bills(int) from public, anon, authenticated;
grant execute on function public.purge_deleted_bills(int) to service_role;
