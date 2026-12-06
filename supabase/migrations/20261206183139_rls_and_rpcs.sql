-- =============================================================================
-- Row Level Security, grants, and the write RPCs.
--
-- Model:
--   * A user can read/write only rows of spaces they are a member of.
--   * Spaces and memberships are NEVER inserted directly by clients:
--     create_space() and join_space() (SECURITY DEFINER) are the only way in.
--   * Global categories/items (space_id is null): readable by any logged-in
--     user, writable by no one (no policy allows space_id null on write).
--   * bill_items have no space_id; their access goes through the parent bill.
--   * anon gets nothing.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Membership helpers. SECURITY DEFINER so policies can check membership
-- without recursing into space_members' own RLS.
-- -----------------------------------------------------------------------------
create function private.is_space_member(p_space_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.space_members m
    where m.space_id = p_space_id and m.user_id = (select auth.uid())
  );
$$;

create function private.is_space_owner(p_space_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.space_members m
    where m.space_id = p_space_id and m.user_id = (select auth.uid()) and m.role = 'owner'
  );
$$;

-- Can the caller read this bill (member of its space)?
create function private.can_read_bill(p_bill_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.bills b
    join public.space_members m on m.space_id = b.space_id and m.user_id = (select auth.uid())
    where b.id = p_bill_id
  );
$$;

-- Can the caller edit this bill (member AND (added it OR space owner))?
create function private.can_edit_bill(p_bill_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.bills b
    join public.space_members m on m.space_id = b.space_id and m.user_id = (select auth.uid())
    where b.id = p_bill_id and (b.added_by = m.user_id or m.role = 'owner')
  );
$$;

revoke all on function private.is_space_member(uuid) from public;
revoke all on function private.is_space_owner(uuid) from public;
revoke all on function private.can_read_bill(uuid) from public;
revoke all on function private.can_edit_bill(uuid) from public;
grant execute on function private.is_space_member(uuid) to authenticated;
grant execute on function private.is_space_owner(uuid) to authenticated;
grant execute on function private.can_read_bill(uuid) to authenticated;
grant execute on function private.can_edit_bill(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Enable RLS everywhere
-- -----------------------------------------------------------------------------
alter table public.spaces        enable row level security;
alter table public.space_members enable row level security;
alter table public.categories    enable row level security;
alter table public.items         enable row level security;
alter table public.bills         enable row level security;
alter table public.bill_items    enable row level security;

-- -----------------------------------------------------------------------------
-- Table privileges (defence in depth on top of RLS).
-- Supabase grants everything to anon/authenticated by default; start from zero.
-- Column lists keep clients from changing space_id, added_by, role, etc.
-- -----------------------------------------------------------------------------
revoke all on public.spaces, public.space_members, public.categories,
              public.items, public.bills, public.bill_items
  from anon, authenticated;

grant select on public.spaces, public.space_members, public.categories,
                public.items, public.bills, public.bill_items
  to authenticated;

-- spaces / space_members: no INSERT or DELETE at all (RPCs only).
grant update (name)         on public.spaces        to authenticated;
grant update (display_name) on public.space_members to authenticated;

grant insert (space_id, name, emoji, is_fixed, sort_order) on public.categories to authenticated;
grant update (name, emoji, is_fixed, sort_order)           on public.categories to authenticated;

grant insert (id, space_id, name, emoji, image_url, default_unit, category_id) on public.items to authenticated;
grant update (name, emoji, image_url, default_unit, category_id)               on public.items to authenticated;

grant insert (id, space_id, added_by, spent_on, total_paise, category_id, payment_mode, note)
  on public.bills to authenticated;
grant update (spent_on, total_paise, category_id, payment_mode, note, deleted_at)
  on public.bills to authenticated;           -- no DELETE: bills are soft-deleted

grant insert (bill_id, item_id, qty, unit, price_paise) on public.bill_items to authenticated;
grant update (item_id, qty, unit, price_paise)          on public.bill_items to authenticated;
grant delete                                            on public.bill_items to authenticated;

-- -----------------------------------------------------------------------------
-- Policies
-- -----------------------------------------------------------------------------

-- spaces
create policy "members read their spaces" on public.spaces
  for select to authenticated
  using (private.is_space_member(id));

create policy "owners rename their spaces" on public.spaces
  for update to authenticated
  using (private.is_space_owner(id))
  with check (private.is_space_owner(id));

-- space_members
create policy "members read co-members" on public.space_members
  for select to authenticated
  using (private.is_space_member(space_id));

create policy "users update their own display name" on public.space_members
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- categories (globals readable, never writable)
create policy "read global and own-space categories" on public.categories
  for select to authenticated
  using (space_id is null or private.is_space_member(space_id));

create policy "members add space categories" on public.categories
  for insert to authenticated
  with check (space_id is not null and private.is_space_member(space_id));

create policy "members edit space categories" on public.categories
  for update to authenticated
  using (space_id is not null and private.is_space_member(space_id))
  with check (space_id is not null and private.is_space_member(space_id));

-- items (globals readable, never writable)
create policy "read global and own-space items" on public.items
  for select to authenticated
  using (space_id is null or private.is_space_member(space_id));

create policy "members add space items" on public.items
  for insert to authenticated
  with check (space_id is not null and private.is_space_member(space_id));

create policy "members edit space items" on public.items
  for update to authenticated
  using (space_id is not null and private.is_space_member(space_id))
  with check (space_id is not null and private.is_space_member(space_id));

-- bills (soft-deleted rows stay readable so Undo can restore them)
create policy "members read space bills" on public.bills
  for select to authenticated
  using (private.is_space_member(space_id));

create policy "members add bills as themselves" on public.bills
  for insert to authenticated
  with check (private.is_space_member(space_id) and added_by = (select auth.uid()));

create policy "adder or owner edits bills" on public.bills
  for update to authenticated
  using (
    private.is_space_member(space_id)
    and (added_by = (select auth.uid()) or private.is_space_owner(space_id))
  )
  with check (private.is_space_member(space_id));

-- bill_items: everything goes through the parent bill
create policy "read items of readable bills" on public.bill_items
  for select to authenticated
  using (private.can_read_bill(bill_id));

create policy "add items to editable bills" on public.bill_items
  for insert to authenticated
  with check (private.can_edit_bill(bill_id));

create policy "edit items of editable bills" on public.bill_items
  for update to authenticated
  using (private.can_edit_bill(bill_id))
  with check (private.can_edit_bill(bill_id));

create policy "delete items of editable bills" on public.bill_items
  for delete to authenticated
  using (private.can_edit_bill(bill_id));

-- =============================================================================
-- Space RPCs (SECURITY DEFINER: the only way to create spaces / memberships)
-- =============================================================================

-- 6 chars from a 31-symbol alphabet without look-alikes (~887M codes).
create function private.generate_invite_code() returns text
language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  bytes bytea := uuid_send(gen_random_uuid()); -- bytes 0..5 are fully random in a v4 UUID
  code text := '';
begin
  for i in 0..5 loop
    code := code || substr(alphabet, (get_byte(bytes, i) % 31) + 1, 1);
  end loop;
  return code;
end;
$$;

-- Display name: given > Google full_name/name > email local part > 'Member'.
create function private.default_display_name(p_user_id uuid, p_given text) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(
    nullif(btrim(left(btrim(p_given), 40)), ''),
    (
      select coalesce(
        nullif(btrim(left(btrim(u.raw_user_meta_data ->> 'full_name'), 40)), ''),
        nullif(btrim(left(btrim(u.raw_user_meta_data ->> 'name'), 40)), ''),
        nullif(left(split_part(u.email, '@', 1), 40), '')
      )
      from auth.users u where u.id = p_user_id
    ),
    'Member'
  );
$$;

revoke all on function private.generate_invite_code() from public;
revoke all on function private.default_display_name(uuid, text) from public;

-- Failed join attempts, for rate limiting invite-code guessing.
create table private.join_attempts (
  user_id      uuid not null,
  attempted_at timestamptz not null default now()
);
create index join_attempts_user_time_idx on private.join_attempts (user_id, attempted_at desc);
revoke all on private.join_attempts from public, anon, authenticated;

/**
 * create_space(name, display_name?) -> the new space.
 * Creates the space and the caller's owner membership in one transaction.
 */
create function public.create_space(p_name text, p_display_name text default null)
returns public.spaces
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid   uuid := auth.uid();
  v_name  text := btrim(coalesce(p_name, ''));
  v_space public.spaces;
begin
  if v_uid is null then
    raise exception 'Login required' using errcode = '42501';
  end if;
  if char_length(v_name) not between 1 and 60 then
    raise exception 'Space name must be 1-60 characters' using errcode = '22023';
  end if;
  if (select count(*) from public.spaces s where s.created_by = v_uid) >= 5 then
    raise exception 'You can create at most 5 spaces' using errcode = '54000';
  end if;

  for attempt in 1..10 loop
    begin
      insert into public.spaces (name, invite_code, created_by)
      values (v_name, private.generate_invite_code(), v_uid)
      returning * into v_space;
      exit;
    exception when unique_violation then
      if attempt = 10 then raise; end if; -- invite code collision: retry
    end;
  end loop;

  insert into public.space_members (space_id, user_id, display_name, role)
  values (v_space.id, v_uid, private.default_display_name(v_uid, p_display_name), 'owner');

  return v_space;
end;
$$;

/**
 * join_space(code, display_name?) -> the joined space, or NULL if the code is wrong.
 * Idempotent: joining a space you are already in just returns it.
 * Wrong codes return NULL (instead of raising) so the attempt is recorded;
 * more than 10 wrong codes in an hour is rejected.
 */
create function public.join_space(p_code text, p_display_name text default null)
returns public.spaces
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid   uuid := auth.uid();
  v_code  text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  v_space public.spaces;
begin
  if v_uid is null then
    raise exception 'Login required' using errcode = '42501';
  end if;

  if (select count(*) from private.join_attempts a
      where a.user_id = v_uid and a.attempted_at > now() - interval '1 hour') >= 10 then
    raise exception 'Too many wrong codes. Try again in an hour.' using errcode = '54000';
  end if;

  select * into v_space from public.spaces s where s.invite_code = v_code;
  if not found then
    insert into private.join_attempts (user_id) values (v_uid);
    return null;
  end if;

  if exists (select 1 from public.space_members m
             where m.space_id = v_space.id and m.user_id = v_uid) then
    return v_space;
  end if;

  if (select count(*) from public.space_members m where m.space_id = v_space.id) >= 20 then
    raise exception 'This space is full' using errcode = '54000';
  end if;

  insert into public.space_members (space_id, user_id, display_name, role)
  values (v_space.id, v_uid, private.default_display_name(v_uid, p_display_name), 'member');

  return v_space;
end;
$$;

-- =============================================================================
-- save_bill: atomic create-or-edit of a bill and its items.
-- SECURITY INVOKER: runs under the caller's RLS. Idempotent on p_id (the
-- client-generated UUID), so offline-queue retries can't create duplicates.
-- p_items: [{ "item_id": uuid, "qty": number, "unit": text, "price_paise": int|null }]
-- Items are replaced wholesale on every call.
-- =============================================================================
create function public.save_bill(
  p_id           uuid,
  p_space_id     uuid,
  p_spent_on     date,
  p_total_paise  bigint,
  p_category_id  uuid,
  p_payment_mode text  default 'upi',
  p_note         text  default null,
  p_items        jsonb default '[]'::jsonb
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

-- RPC execute: logged-in users only.
revoke all on function public.create_space(text, text) from public, anon;
revoke all on function public.join_space(text, text) from public, anon;
revoke all on function public.save_bill(uuid, uuid, date, bigint, uuid, text, text, jsonb) from public, anon;
grant execute on function public.create_space(text, text) to authenticated;
grant execute on function public.join_space(text, text) to authenticated;
grant execute on function public.save_bill(uuid, uuid, date, bigint, uuid, text, text, jsonb) to authenticated;
