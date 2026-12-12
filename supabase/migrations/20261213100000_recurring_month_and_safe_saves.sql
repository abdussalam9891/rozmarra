-- =============================================================================
-- Audit fixes, round 1 (docs/audit/report.md).
--
-- F-04  A recurring rule posts at most ONE bill per calendar month (was: per
--       exact date). Moving an auto bill to another day, or changing the
--       rule's day, no longer makes post_due_recurring add the month again.
--       A changed day only applies from the current month on (no back-posting).
-- F-16  A new rule may start on the 1st of the current month, so "add this
--       month's too" can post a day that already passed.
-- F-03  save_bill(p_insert_only => true) for offline-queue replays: if the bill
--       is already on the server it is left exactly as it is now (it may have
--       been edited or deleted since), never overwritten.
-- F-33  save_bill refuses spent_on later than tomorrow (IST).
-- F-02  save_push_subscription(): saves this phone's endpoint for the caller,
--       taking it over from whoever had it before (a shared phone after logout).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- F-04: once per month.
-- Existing data first: if any rule already has two bills in one month the new
-- unique index can't be built. Nothing is deleted here: the migration stops and
-- lists them, so a person decides which one is the extra (e.g. set its
-- recurring_id to null to keep it as a normal bill, or soft-delete it).
-- -----------------------------------------------------------------------------
do $$
declare
  v_dups text;
begin
  select string_agg(format('rule %s, %s: %s', d.recurring_id, d.month, d.bills), E'\n')
    into v_dups
  from (
    select b.recurring_id,
           to_char(b.spent_on, 'YYYY-MM') as month,
           string_agg(b.id::text || ' (' || b.spent_on
                      || case when b.deleted_at is not null then ', deleted' else '' end || ')',
                      ', ' order by b.spent_on, b.created_at) as bills
    from public.bills b
    where b.recurring_id is not null
    group by b.recurring_id, to_char(b.spent_on, 'YYYY-MM')
    having count(*) > 1
  ) d;

  if v_dups is not null then
    raise exception 'Recurring bills posted twice in one month. Nothing was changed; resolve these first.'
      using errcode = '23505', detail = v_dups;
  end if;
end $$;

drop index public.bills_recurring_once_idx;
-- Over all rows, deleted ones included, so a month whose bill was deleted stays
-- skipped. ::timestamp picks the immutable date_trunc (a plain date would use
-- the timestamptz version, which depends on the session time zone).
create unique index bills_recurring_month_idx
  on public.bills (recurring_id, (date_trunc('month', spent_on::timestamp)))
  where recurring_id is not null;

-- -----------------------------------------------------------------------------
-- F-16 + F-04: starts_on is client-writable on insert, but only as today (the
-- default) or the 1st of this month. A changed day_of_month applies from this
-- month on, so months before it are never back-posted.
-- -----------------------------------------------------------------------------
create or replace function private.recurring_before_write() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_today       date := (now() at time zone 'Asia/Kolkata')::date;
  v_month_start date := date_trunc('month', v_today::timestamp)::date;
begin
  if not exists (select 1 from public.categories c
                 where c.id = new.category_id and (c.space_id is null or c.space_id = new.space_id)) then
    raise exception 'Category does not belong to this space' using errcode = '23514';
  end if;

  if tg_op = 'INSERT' then
    if new.starts_on is null or new.starts_on not between v_month_start and v_today then
      raise exception 'starts_on must be today or the 1st of this month' using errcode = '22023';
    end if;
  elsif new.day_of_month is distinct from old.day_of_month then
    new.starts_on := greatest(old.starts_on, v_month_start);
  end if;
  return new;
end;
$$;
revoke all on function private.recurring_before_write() from public;

grant insert (starts_on) on public.recurring_bills to authenticated;

/**
 * post_due_recurring(space) -> number of bills created.
 * For each rule, every month from starts_on up to today whose day has come
 * gets one bill (catches up after a gap), unless that month already has a bill
 * from this rule, whatever its date, deleted or not. Idempotent.
 */
create or replace function public.post_due_recurring(p_space_id uuid) returns int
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
    v_month := date_trunc('month', r.starts_on::timestamp)::date;
    while v_month <= v_today loop
      v_day := v_month + (r.day_of_month - 1);
      if v_day >= r.starts_on and v_day <= v_today
         and not exists (select 1 from public.bills b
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
      v_month := (v_month + interval '1 month')::date;
    end loop;
  end loop;
  return v_count;
end;
$$;

-- -----------------------------------------------------------------------------
-- save_bill: F-33 date bound and F-03 insert-only replays.
-- Same parameters as before plus p_insert_only (default false), so callers that
-- don't pass it behave exactly as before.
-- -----------------------------------------------------------------------------
drop function public.save_bill(uuid, uuid, date, bigint, uuid, text, text, jsonb);

create function public.save_bill(
  p_id           uuid,
  p_space_id     uuid,
  p_spent_on     date,
  p_total_paise  bigint,
  p_category_id  uuid,
  p_payment_mode text    default 'upi',
  p_note         text    default null,
  p_items        jsonb   default '[]'::jsonb,
  p_insert_only  boolean default false
) returns uuid
language plpgsql volatile security invoker set search_path = '' as $$
declare
  v_space uuid;
begin
  if p_id is null then
    raise exception 'p_id is required (client-generated UUID)' using errcode = '22023';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'p_items must be a JSON array' using errcode = '22023';
  end if;
  if jsonb_array_length(p_items) > 100 then
    raise exception 'Too many items in one bill' using errcode = '22023';
  end if;
  -- Tomorrow is allowed: a phone a little ahead of IST, or "kal" said late at night.
  if p_spent_on > (now() at time zone 'Asia/Kolkata')::date + 1 then
    raise exception 'spent_on is in the future' using errcode = '22023';
  end if;

  if coalesce(p_insert_only, false) then
    insert into public.bills as b
      (id, space_id, added_by, spent_on, total_paise, category_id, payment_mode, note)
    values
      (p_id, p_space_id, auth.uid(), p_spent_on, p_total_paise, p_category_id,
       coalesce(p_payment_mode, 'upi'), nullif(btrim(p_note), ''))
    on conflict (id) do nothing
    returning b.space_id into v_space;
    if not found then
      -- Already on the server (the first try did land): keep it as it is now.
      return p_id;
    end if;
  else
    insert into public.bills as b
      (id, space_id, added_by, spent_on, total_paise, category_id, payment_mode, note)
    values
      (p_id, p_space_id, auth.uid(), p_spent_on, p_total_paise, p_category_id,
       coalesce(p_payment_mode, 'upi'), nullif(btrim(p_note), ''))
    on conflict (id) do update set
      spent_on     = excluded.spent_on,
      total_paise  = excluded.total_paise,
      category_id  = excluded.category_id,
      payment_mode = excluded.payment_mode,
      note         = excluded.note
    returning b.space_id into v_space;
  end if;

  if v_space is distinct from p_space_id then
    raise exception 'Bill belongs to another space' using errcode = '42501';
  end if;

  delete from public.bill_items bi where bi.bill_id = p_id;

  insert into public.bill_items (bill_id, item_id, qty, unit, price_paise)
  select p_id, x.item_id, coalesce(x.qty, 1), coalesce(x.unit, 'pcs'), x.price_paise
  from jsonb_to_recordset(p_items) as x(item_id uuid, qty numeric, unit text, price_paise bigint);

  return p_id;
end;
$$;
revoke all on function public.save_bill(uuid, uuid, date, bigint, uuid, text, text, jsonb, boolean) from public, anon;
grant execute on function public.save_bill(uuid, uuid, date, bigint, uuid, text, text, jsonb, boolean) to authenticated;

-- -----------------------------------------------------------------------------
-- F-02: one phone = one endpoint = one row. Whoever turns reminders on there
-- now gets it, even if the row was someone else's (RLS hid it, so a plain
-- insert failed with a unique violation).
-- -----------------------------------------------------------------------------
create function public.save_push_subscription(
  p_endpoint text,
  p_p256dh   text,
  p_auth     text,
  p_lang     text
) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'Login required' using errcode = '42501';
  end if;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, lang)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth, p_lang)
  on conflict (endpoint) do update set
    user_id = excluded.user_id,
    p256dh  = excluded.p256dh,
    auth    = excluded.auth,
    lang    = excluded.lang;
end;
$$;
revoke all on function public.save_push_subscription(text, text, text, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text, text) to authenticated;
