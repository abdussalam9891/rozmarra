-- =============================================================================
-- RLS / tenancy tests (pgTAP)
--   Local:  npx supabase test db
--   Remote: npx supabase test db --remote      (linked project)
-- Everything runs in one transaction and is rolled back: no data is left behind.
--
-- Cast:
--   A (Asha)  owner of "Asha Family"  (space_a)
--   B (Bilal) owner of "Bilal Family" (space_b)   <- the outsider
--   C (Chand) joins space_a with A's invite code as a plain member
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(81);

-- ---------------------------------------------------------------------------
-- Test helpers (rolled back with everything else)
-- ---------------------------------------------------------------------------
create schema tests;
grant usage on schema tests to anon, authenticated;

create function tests.login_as(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;

create function tests.login_as_anon() returns void language plpgsql as $$
begin
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
end $$;

create function tests.id(p_name text) returns uuid language sql stable as $$
  select current_setting('test.' || p_name)::uuid
$$;

create function tests.today() returns date language sql stable as $$
  select (now() at time zone 'Asia/Kolkata')::date
$$;

-- ---------------------------------------------------------------------------
-- Fixtures
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('11111111-1111-4111-8111-111111111111', 'asha@rozmarra.test',  '{"full_name":"Asha Khan"}',    'authenticated', 'authenticated'),
  ('22222222-2222-4222-8222-222222222222', 'bilal@rozmarra.test', '{"full_name":"Bilal Shaikh"}', 'authenticated', 'authenticated'),
  ('33333333-3333-4333-8333-333333333333', 'chand@rozmarra.test', '{}',                           'authenticated', 'authenticated');

do $$ begin
  perform set_config('test.user_a', '11111111-1111-4111-8111-111111111111', true);
  perform set_config('test.user_b', '22222222-2222-4222-8222-222222222222', true);
  perform set_config('test.user_c', '33333333-3333-4333-8333-333333333333', true);
  perform set_config('test.cat_ration', (select id::text from public.categories where space_id is null and name = 'Ration / Groceries'), true);
  perform set_config('test.cat_dairy',  (select id::text from public.categories where space_id is null and name = 'Doodh & Dairy'), true);
  perform set_config('test.item_milk',  (select id::text from public.items where space_id is null and name = 'Milk packet'), true);
end $$;

-- A and B each create a space (through the RPC — the only way).
select tests.login_as(tests.id('user_a'));
do $$ declare s public.spaces; begin
  select * into s from public.create_space('Asha Family');
  perform set_config('test.space_a', s.id::text, true);
  perform set_config('test.code_a', s.invite_code, true);
end $$;

select tests.login_as(tests.id('user_b'));
do $$ declare s public.spaces; begin
  select * into s from public.create_space('Bilal Family');
  perform set_config('test.space_b', s.id::text, true);
end $$;

-- =============================================================================
-- 1. Joining with an invite code (C)
-- =============================================================================
select tests.login_as(tests.id('user_c'));

select is((select id from public.join_space(current_setting('test.code_a'))), tests.id('space_a'),
  'C joins A''s space with the invite code');
select is((select count(*)::int from public.space_members where space_id = tests.id('space_a')), 2,
  'C sees both members of the shared space');
select is((select id from public.join_space(' ' || lower(current_setting('test.code_a')) || ' ')), tests.id('space_a'),
  'join_space is idempotent, trims and ignores case');
select is((select count(*)::int from public.space_members where space_id = tests.id('space_a')), 2,
  'joining twice does not duplicate the membership');
select is((select role from public.space_members where space_id = tests.id('space_a') and user_id = tests.id('user_c')), 'member',
  'joiner gets role member');
select is((select display_name from public.space_members where space_id = tests.id('space_a') and user_id = tests.id('user_c')), 'chand',
  'display name falls back to the email local part');

-- =============================================================================
-- 2. Space isolation (A vs B)
-- =============================================================================
select tests.login_as(tests.id('user_a'));

select is((select count(*)::int from public.spaces), 1, 'A sees exactly one space');
select is((select role from public.space_members where space_id = tests.id('space_a') and user_id = tests.id('user_a')), 'owner',
  'creator is the owner');
select is((select display_name from public.space_members where space_id = tests.id('space_a') and user_id = tests.id('user_a')), 'Asha Khan',
  'display name comes from Google full_name');
select is((select count(*)::int from public.spaces where id = tests.id('space_b')), 0, 'A cannot read B''s space');
select is((select count(*)::int from public.space_members where space_id = tests.id('space_b')), 0, 'A cannot read B''s members');

select tests.login_as(tests.id('user_b'));

select is((select count(*)::int from public.spaces), 1, 'B sees exactly one space');
select is((select count(*)::int from public.spaces where id = tests.id('space_a')), 0, 'B cannot read A''s space');
select ok((select id from public.join_space('IIIIII')) is null, 'a wrong invite code returns null');

-- =============================================================================
-- 3. No direct writes to spaces / memberships
-- =============================================================================
select throws_ok($$ insert into public.spaces (name, invite_code) values ('Sneaky', 'ABCDEF') $$,
  '42501', null, 'B cannot insert a space directly');
select throws_ok($$ insert into public.space_members (space_id, user_id, display_name)
                    values (tests.id('space_a'), tests.id('user_b'), 'Bilal') $$,
  '42501', null, 'B cannot insert himself into A''s space');
select throws_ok($$ update public.space_members set role = 'owner' where user_id = tests.id('user_b') $$,
  '42501', null, 'members cannot change their role');
select throws_ok($$ delete from public.space_members where space_id = tests.id('space_a') $$,
  '42501', null, 'memberships cannot be deleted directly');
with u as (update public.spaces set name = 'Hacked' where id = tests.id('space_a') returning 1)
select is(count(*)::int, 0, 'B cannot rename A''s space') from u;
with u as (update public.space_members set display_name = 'Bilal B.' where user_id = tests.id('user_b') returning 1)
select is(count(*)::int, 1, 'B can change his own display name') from u;

-- =============================================================================
-- 4. Global categories/items: readable by everyone, writable by no one (as B)
-- =============================================================================
select is((select count(*)::int from public.categories where space_id is null), 11, 'global categories are readable');
select is((select count(*)::int from public.items where space_id is null), 40, 'global items are readable');
select throws_ok($$ insert into public.categories (space_id, name, emoji) values (null, 'Hack', '🙂') $$,
  '42501', null, 'nobody can insert a global category');
with u as (update public.categories set name = name || '!' where space_id is null returning 1)
select is(count(*)::int, 0, 'nobody can update a global category') from u;
select throws_ok($$ delete from public.categories where space_id is null $$,
  '42501', null, 'nobody can delete a global category');
select throws_ok($$ insert into public.items (space_id, name) values (null, 'Hack item') $$,
  '42501', null, 'nobody can insert a global item');
with u as (update public.items set name = name || '!' where space_id is null returning 1)
select is(count(*)::int, 0, 'nobody can update a global item') from u;

-- B's own space data (fixtures)
do $$ declare v uuid; begin
  insert into public.categories (space_id, name, emoji)
    values (tests.id('space_b'), 'Bilal Special', '⭐') returning id into v;
  perform set_config('test.cat_b', v::text, true);
  insert into public.items (space_id, name, emoji, default_unit)
    values (tests.id('space_b'), 'Bilal item', '⭐', 'pcs') returning id into v;
  perform set_config('test.item_b', v::text, true);
  perform public.save_bill('b1b1b1b1-0000-4000-8000-000000000001', tests.id('space_b'), tests.today(),
                           25000, tests.id('cat_ration'));
end $$;

select is((select count(*)::int from public.categories where space_id = tests.id('space_b')), 1,
  'B can add a category to his own space');
select is((select count(*)::int from public.items where space_id = tests.id('space_b')), 1,
  'B can add an item to his own space');

-- =============================================================================
-- 5. A writes bills (save_bill, idempotency, integrity)
-- =============================================================================
select tests.login_as(tests.id('user_a'));

do $$ declare v uuid; begin
  insert into public.items (space_id, name, emoji, default_unit)
    values (tests.id('space_a'), 'Khari biscuit', '🥐', 'packet') returning id into v;
  perform set_config('test.item_a', v::text, true);
  insert into public.categories (space_id, name, emoji)
    values (tests.id('space_a'), 'Asha Special', '🌸');
end $$;

select lives_ok($$
  select public.save_bill(
    'a1a1a1a1-0000-4000-8000-000000000001', tests.id('space_a'), tests.today(), 50000,
    tests.id('cat_ration'), 'upi', 'Monthly ration',
    jsonb_build_array(
      jsonb_build_object('item_id', tests.id('item_milk'), 'qty', 2, 'unit', 'packet', 'price_paise', 7000),
      jsonb_build_object('item_id', tests.id('item_a'),    'qty', 1, 'unit', 'packet')))
$$, 'A saves an itemised bill via save_bill');
select lives_ok($$
  select public.save_bill(
    'a1a1a1a1-0000-4000-8000-000000000001', tests.id('space_a'), tests.today(), 50000,
    tests.id('cat_ration'), 'upi', 'Monthly ration',
    jsonb_build_array(
      jsonb_build_object('item_id', tests.id('item_milk'), 'qty', 2, 'unit', 'packet', 'price_paise', 7000),
      jsonb_build_object('item_id', tests.id('item_a'),    'qty', 1, 'unit', 'packet')))
$$, 'retrying save_bill with the same id succeeds (offline retry)');
select is((select count(*)::int from public.bills where id = 'a1a1a1a1-0000-4000-8000-000000000001'), 1,
  'retry did not duplicate the bill');
select is((select count(*)::int from public.bill_items where bill_id = 'a1a1a1a1-0000-4000-8000-000000000001'), 2,
  'retry did not duplicate the items');
select lives_ok($$
  insert into public.bills (id, space_id, added_by, total_paise, category_id)
  values ('a2a2a2a2-0000-4000-8000-000000000002', tests.id('space_a'), tests.id('user_a'), 7000, tests.id('cat_dairy'))
$$, 'A inserts a bill directly');
select is((select spent_on from public.bills where id = 'a2a2a2a2-0000-4000-8000-000000000002'), tests.today(),
  'spent_on defaults to today in IST');
select throws_ok($$
  insert into public.bills (space_id, added_by, total_paise, category_id)
  values (tests.id('space_a'), tests.id('user_c'), 100, tests.id('cat_dairy'))
$$, '42501', null, 'A cannot add a bill as someone else');
select throws_ok($$
  insert into public.bills (space_id, added_by, total_paise, category_id)
  values (tests.id('space_a'), tests.id('user_a'), 100, tests.id('cat_b'))
$$, '23514', null, 'A cannot use another space''s category');
select throws_ok($$
  select public.save_bill('deadbeef-0000-4000-8000-000000000001', tests.id('space_a'), tests.today(), 100,
    tests.id('cat_ration'), 'upi', null,
    jsonb_build_array(jsonb_build_object('item_id', tests.id('item_b'), 'qty', 1, 'unit', 'pcs')))
$$, '23514', null, 'A cannot use another space''s item');
select is((select unit_price_paise from public.item_last_price
           where space_id = tests.id('space_a') and item_id = tests.id('item_milk')), 3500::bigint,
  'item_last_price gives the per-unit price (₹70 for 2 → ₹35)');

-- Positive controls: A sees her own data through the read functions, so the
-- zeros B gets in section 6 mean "filtered", not "function is broken".
select is((select count(*)::int from public.space_categories(tests.id('space_a')) where is_custom), 1,
  'control: A sees her custom category via space_categories()');
select is((select use_count from public.space_categories(tests.id('space_a')) where id = tests.id('cat_ration')), 1,
  'control: A sees her category usage via space_categories()');
select is((select use_count from public.space_items(tests.id('space_a')) where id = tests.id('item_milk')), 1,
  'control: A sees her item usage via space_items()');

-- =============================================================================
-- 6. B attacks A's data
-- =============================================================================
select tests.login_as(tests.id('user_b'));

select is((select count(*)::int from public.bills where space_id <> tests.id('space_b')), 0,
  'B sees only his own space''s bills');
select is((select count(*)::int from public.bill_items where bill_id = 'a1a1a1a1-0000-4000-8000-000000000001'), 0,
  'B cannot read A''s bill items');
select is((select count(*)::int from public.items where space_id = tests.id('space_a')), 0,
  'B cannot read A''s custom items');
select is((select count(*)::int from public.item_last_price where space_id = tests.id('space_a')), 0,
  'B cannot read A''s last prices');
select is((select count(*)::int from public.space_items(tests.id('space_a')) where is_custom), 0,
  'space_items() does not leak A''s custom items');
select is((select coalesce(sum(use_count), 0)::int from public.space_items(tests.id('space_a'))), 0,
  'space_items() does not leak A''s buying counts');
select is((select count(*)::int from public.space_categories(tests.id('space_a')) where is_custom), 0,
  'space_categories() does not leak A''s custom categories');
select is((select coalesce(sum(use_count), 0)::int from public.space_categories(tests.id('space_a'))), 0,
  'space_categories() does not leak A''s category usage');
select throws_ok($$
  insert into public.bills (space_id, added_by, total_paise, category_id)
  values (tests.id('space_a'), tests.id('user_b'), 100, tests.id('cat_ration'))
$$, '42501', null, 'B cannot add a bill to A''s space');
select throws_ok($$
  insert into public.bill_items (bill_id, item_id, qty, unit)
  values ('a1a1a1a1-0000-4000-8000-000000000001', tests.id('item_milk'), 1, 'packet')
$$, '42501', null, 'B cannot add items to A''s bill');
with u as (update public.bills set total_paise = 1 where id = 'a1a1a1a1-0000-4000-8000-000000000001' returning 1)
select is(count(*)::int, 0, 'B cannot edit A''s bill') from u;
with u as (update public.bills set deleted_at = now() where id = 'a1a1a1a1-0000-4000-8000-000000000001' returning 1)
select is(count(*)::int, 0, 'B cannot soft-delete A''s bill') from u;
with u as (delete from public.bill_items where bill_id = 'a1a1a1a1-0000-4000-8000-000000000001' returning 1)
select is(count(*)::int, 0, 'B cannot delete A''s bill items') from u;
select throws_ok($$
  select public.save_bill('a1a1a1a1-0000-4000-8000-000000000001', tests.id('space_b'), tests.today(), 1,
    tests.id('cat_ration'))
$$, '42501', null, 'B cannot hijack A''s bill id through save_bill');
select throws_ok($$ select public.get_month_insights(tests.id('space_a'), tests.today()) $$,
  '42501', null, 'B cannot read A''s insights');
select throws_ok($$
  update public.bills set space_id = tests.id('space_a') where id = 'b1b1b1b1-0000-4000-8000-000000000001'
$$, '42501', null, 'B cannot move his bill into A''s space');
select throws_ok($$ delete from public.bills where id = 'b1b1b1b1-0000-4000-8000-000000000001' $$,
  '42501', null, 'bills cannot be hard-deleted (soft delete only)');

-- Invite-code guessing is rate limited: B already has 1 wrong attempt; 9 more hits the limit.
do $$ begin
  for i in 1..9 loop perform public.join_space('IIIIII'); end loop;
end $$;
select throws_ok($$ select public.join_space('IIIIII') $$,
  '54000', null, 'more than 10 wrong invite codes per hour are blocked');

-- =============================================================================
-- 7. Member C vs owner A inside the shared space
-- =============================================================================
select tests.login_as(tests.id('user_c'));

select is((select count(*)::int from public.bills where id = 'a1a1a1a1-0000-4000-8000-000000000001'), 1,
  'C sees A''s bill in their shared space');
select is((select count(*)::int from public.bill_items where bill_id = 'a1a1a1a1-0000-4000-8000-000000000001'), 2,
  'C sees its items');
with u as (update public.bills set total_paise = 1 where id = 'a1a1a1a1-0000-4000-8000-000000000001' returning 1)
select is(count(*)::int, 0, 'C (member) cannot edit a bill someone else added') from u;
select throws_ok($$
  insert into public.bill_items (bill_id, item_id, qty, unit)
  values ('a1a1a1a1-0000-4000-8000-000000000001', tests.id('item_milk'), 1, 'packet')
$$, '42501', null, 'C cannot add items to A''s bill');
select lives_ok($$
  select public.save_bill('c1c1c1c1-0000-4000-8000-000000000001', tests.id('space_a'), tests.today(), 10000,
    tests.id('cat_dairy'), 'cash')
$$, 'C adds her own bill');

select tests.login_as(tests.id('user_a'));

with u as (update public.bills set total_paise = 12000 where id = 'c1c1c1c1-0000-4000-8000-000000000001' returning 1)
select is(count(*)::int, 1, 'owner A can edit C''s bill') from u;
with u as (update public.bills set deleted_at = now() where id = 'a2a2a2a2-0000-4000-8000-000000000002' returning 1)
select is(count(*)::int, 1, 'A soft-deletes her bill') from u;
select is((select count(*)::int from public.bills where space_id = tests.id('space_a') and deleted_at is null), 2,
  'soft-deleted bill is hidden by deleted_at filter');
with u as (update public.bills set deleted_at = null where id = 'a2a2a2a2-0000-4000-8000-000000000002' returning 1)
select is(count(*)::int, 1, 'Undo restores the bill') from u;

-- =============================================================================
-- 8. Insights aggregate (A's space: 50000 + 7000 + 12000)
-- =============================================================================
-- Last month, for the like-for-like comparison: day 1 always counts, its last
-- day only when the whole month is compared (today's day >= its length).
insert into public.bills (space_id, added_by, total_paise, category_id, spent_on) values
  (tests.id('space_a'), tests.id('user_a'), 4000, tests.id('cat_dairy'),
   (date_trunc('month', tests.today()) - interval '1 month')::date),
  (tests.id('space_a'), tests.id('user_a'), 3000, tests.id('cat_dairy'),
   (date_trunc('month', tests.today()) - interval '1 day')::date);
do $$ begin
  perform set_config('test.insights', public.get_month_insights(tests.id('space_a'), tests.today())::text, true);
end $$;
select is((current_setting('test.insights')::jsonb ->> 'total_paise')::bigint, 69000::bigint,
  'insights total excludes nothing it should include');
select is((current_setting('test.insights')::jsonb ->> 'variable_paise')::bigint, 69000::bigint,
  'all of it is variable spending');
select is(jsonb_array_length(current_setting('test.insights')::jsonb -> 'members'), 2,
  'per-member totals cover both members');
select is((select (c ->> 'itemised_paise')::bigint
           from jsonb_array_elements(current_setting('test.insights')::jsonb -> 'categories') c
           where c ->> 'name' = 'Ration / Groceries'), 50000::bigint,
  'itemised share is computed per category');
select is(current_setting('test.insights')::jsonb -> 'top_items' -> 0 ->> 'name', 'Milk packet',
  'top repeated items ranked');
select is((current_setting('test.insights')::jsonb ->> 'compare_days')::int,
  case when extract(day from tests.today()) >= extract(day from date_trunc('month', tests.today()) - interval '1 day')
    then null else extract(day from tests.today())::int end,
  'current month is compared with the same days of last month (all of it when last month is that short)');
select is((current_setting('test.insights')::jsonb ->> 'prev_total_paise')::bigint,
  case when extract(day from tests.today()) >= extract(day from date_trunc('month', tests.today()) - interval '1 day')
    then 7000 else 4000 end::bigint,
  'last month''s total counts only the days compared');

-- =============================================================================
-- 9. Anonymous users get nothing
-- =============================================================================
select tests.login_as_anon();

select throws_ok($$ select * from public.spaces $$,     '42501', null, 'anon cannot read spaces');
select throws_ok($$ select * from public.categories $$, '42501', null, 'anon cannot read categories');
select throws_ok($$ select * from public.bills $$,      '42501', null, 'anon cannot read bills');
select throws_ok($$ select public.create_space('x') $$, '42501', null, 'anon cannot create a space');
select throws_ok($$ select public.join_space('ABCDEF') $$, '42501', null, 'anon cannot join a space');

select * from finish();
rollback;
