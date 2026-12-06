-- =============================================================================
-- Rozmarra core schema
--   * Money is integer paise (bigint). ₹70 -> 7000. Never floats.
--   * spent_on is an IST (Asia/Kolkata) calendar date.
--   * Every tenant row hangs off a space (space_id, or bill_id -> bills.space_id).
-- RLS policies, grants and RPCs are in the next migration.
-- =============================================================================

-- Internal helpers live in `private`, which is NOT exposed through the API.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- -----------------------------------------------------------------------------
-- spaces: a household (or, later, a student group)
-- -----------------------------------------------------------------------------
create table public.spaces (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) between 1 and 60),
  type        text not null default 'family' check (type in ('family', 'student')),
  -- 6 chars, no look-alikes (no I, L, O, 0, 1)
  invite_code text not null unique check (invite_code ~ '^[A-HJKMNP-Z2-9]{6}$'),
  created_by  uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- space_members
-- -----------------------------------------------------------------------------
create table public.space_members (
  space_id     uuid not null references public.spaces (id) on delete cascade,
  user_id      uuid not null references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 40),
  role         text not null default 'member' check (role in ('owner', 'member')),
  joined_at    timestamptz not null default now(),
  primary key (space_id, user_id)
);
create index space_members_user_id_idx on public.space_members (user_id);

-- -----------------------------------------------------------------------------
-- categories: space_id null = global default (read-only for everyone)
-- -----------------------------------------------------------------------------
create table public.categories (
  id         uuid primary key default gen_random_uuid(),
  space_id   uuid references public.spaces (id) on delete cascade,
  name       text not null check (char_length(btrim(name)) between 1 and 40),
  emoji      text not null default '➕' check (char_length(emoji) between 1 and 16),
  is_fixed   boolean not null default false,
  sort_order int not null default 100,
  created_at timestamptz not null default now()
);
create unique index categories_space_name_key
  on public.categories (space_id, lower(name)) nulls not distinct;

-- -----------------------------------------------------------------------------
-- items: space_id null = global starter item (read-only for everyone)
-- -----------------------------------------------------------------------------
create table public.items (
  id           uuid primary key default gen_random_uuid(),
  space_id     uuid references public.spaces (id) on delete cascade,
  name         text not null check (char_length(btrim(name)) between 1 and 60),
  emoji        text not null default '🏷️' check (char_length(emoji) between 1 and 16),
  -- Optional picture; the UI falls back to emoji when null.
  image_url    text check (image_url is null or image_url ~ '^https://'),
  default_unit text not null default 'pcs'
               check (default_unit in ('pcs', 'packet', 'kg', 'g', 'l', 'ml', 'dozen')),
  category_id  uuid references public.categories (id) on delete set null,
  sort_order   int not null default 1000, -- starter order; fallback when a space has no history
  created_by   uuid default auth.uid() references auth.users (id) on delete set null,
  created_at   timestamptz not null default now()
);
create unique index items_space_name_key
  on public.items (space_id, lower(name)) nulls not distinct;
create index items_category_id_idx on public.items (category_id);

-- -----------------------------------------------------------------------------
-- bills: the bill total is the truth; items are optional detail.
-- id is generated on the client so offline retries can't create duplicates.
-- -----------------------------------------------------------------------------
create table public.bills (
  id            uuid primary key default gen_random_uuid(),
  space_id      uuid not null references public.spaces (id) on delete cascade,
  added_by      uuid default auth.uid() references auth.users (id) on delete set null,
  spent_on      date not null default ((now() at time zone 'Asia/Kolkata')::date)
                check (spent_on >= date '2000-01-01'),
  -- null only for "price forgotten" entries
  total_paise   bigint check (total_paise is null or total_paise between 1 and 10000000000),
  category_id   uuid not null references public.categories (id) on delete restrict,
  payment_mode  text not null default 'upi' check (payment_mode in ('cash', 'upi', 'card', 'other')),
  note          text check (note is null or char_length(note) <= 200),
  price_missing boolean generated always as (total_paise is null) stored,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  deleted_at    timestamptz -- soft delete, so Undo is a single update
);
create index bills_space_spent_on_idx on public.bills (space_id, spent_on desc, created_at desc);
create index bills_category_id_idx on public.bills (category_id);

-- -----------------------------------------------------------------------------
-- bill_items: no space_id of its own; tenancy comes from the parent bill.
-- -----------------------------------------------------------------------------
create table public.bill_items (
  id          uuid primary key default gen_random_uuid(),
  bill_id     uuid not null references public.bills (id) on delete cascade,
  item_id     uuid not null references public.items (id) on delete restrict,
  qty         numeric(10, 2) not null default 1 check (qty > 0),
  unit        text not null default 'pcs' check (unit in ('pcs', 'packet', 'kg', 'g', 'l', 'ml', 'dozen')),
  price_paise bigint check (price_paise is null or price_paise between 0 and 10000000000),
  created_at  timestamptz not null default now()
);
comment on column public.bill_items.price_paise is
  'Line total in paise for this qty (what was paid for the line), not a per-unit price. Optional.';
create index bill_items_bill_id_idx on public.bill_items (bill_id);
create index bill_items_item_id_idx on public.bill_items (item_id);

-- =============================================================================
-- Integrity triggers (SECURITY DEFINER so they can see rows RLS hides from the
-- caller, e.g. to detect a category/item that belongs to another space).
-- =============================================================================

create function private.bills_before_write() returns trigger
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

  if tg_op = 'INSERT' or new.category_id is distinct from old.category_id then
    select c.space_id into v_cat_space from public.categories c where c.id = new.category_id;
    if v_cat_space is not null and v_cat_space <> new.space_id then
      raise exception 'category belongs to another space' using errcode = '23514';
    end if;
  end if;

  return new;
end;
$$;

create trigger bills_before_write
  before insert or update on public.bills
  for each row execute function private.bills_before_write();

create function private.bill_items_before_write() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_bill_space uuid;
  v_item_space uuid;
begin
  if tg_op = 'UPDATE' and new.bill_id is distinct from old.bill_id then
    raise exception 'bill_id cannot be changed' using errcode = '42501';
  end if;

  select b.space_id into v_bill_space from public.bills b where b.id = new.bill_id;
  select i.space_id into v_item_space from public.items i where i.id = new.item_id;
  if v_item_space is not null and v_item_space <> v_bill_space then
    raise exception 'item belongs to another space' using errcode = '23514';
  end if;

  return new;
end;
$$;

create trigger bill_items_before_write
  before insert or update on public.bill_items
  for each row execute function private.bill_items_before_write();

create function private.items_before_write() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_cat_space uuid;
begin
  if new.category_id is not null then
    select c.space_id into v_cat_space from public.categories c where c.id = new.category_id;
    if v_cat_space is not null and v_cat_space is distinct from new.space_id then
      raise exception 'category belongs to another space' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

create trigger items_before_write
  before insert or update on public.items
  for each row execute function private.items_before_write();

-- Trigger functions are never called directly.
revoke all on function private.bills_before_write() from public;
revoke all on function private.bill_items_before_write() from public;
revoke all on function private.items_before_write() from public;
