-- =============================================================================
-- Bill date rules, in the bills trigger so every write path obeys them
-- (save_bill, a direct table update, post_due_recurring):
--   F-33  spent_on at most tomorrow (IST). Moved here from save_bill.
--         Checked on insert and when spent_on changes, so an old row with a
--         far-future date can still be soft-deleted.
--   F-04  An auto-added recurring bill can't move to another month (it would
--         leave its month empty for the next run, or collide with the
--         target month's bill). Within its month it can move freely. The
--         error's DETAIL is the rule id, so the app can name the rule.
-- =============================================================================

create or replace function private.bills_before_write() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_cat_space uuid;
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.updated_at := now();
  else
    if new.space_id is distinct from old.space_id
       or new.created_at is distinct from old.created_at
       -- added_by may only become null (the adder's account was deleted)
       or (new.added_by is distinct from old.added_by and new.added_by is not null) then
      raise exception 'space_id, added_by and created_at cannot be changed'
        using errcode = '42501';
    end if;
    new.updated_at := now();
  end if;

  if tg_op = 'INSERT' or new.spent_on is distinct from old.spent_on then
    -- Tomorrow is allowed: a phone a little ahead of IST, or "kal" said late at night.
    if new.spent_on > (now() at time zone 'Asia/Kolkata')::date + 1 then
      raise exception 'spent_on is in the future' using errcode = '22023';
    end if;
  end if;

  if tg_op = 'UPDATE' and old.recurring_id is not null
     and date_trunc('month', new.spent_on::timestamp) <> date_trunc('month', old.spent_on::timestamp) then
    raise exception 'auto bill cannot move to another month'
      using errcode = '23514', detail = old.recurring_id::text;
  end if;

  if tg_op = 'INSERT' or new.category_id is distinct from old.category_id then
    select c.space_id into v_cat_space from public.categories c where c.id = new.category_id;
    if v_cat_space is not null and v_cat_space <> new.space_id then
      raise exception 'category belongs to another space' using errcode = '23514';
    end if;
  end if;

  return new;
end;
$$;
revoke all on function private.bills_before_write() from public;

-- save_bill without its own date check (same signature and grants).
create or replace function public.save_bill(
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
  -- spent_on (at most tomorrow, auto bills stay in their month): checked by the bills trigger.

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

