-- =============================================================================
-- History feed tests (pgTAP): space_history, soft delete / restore.
--   Remote, no Docker: npm run db:test:remote
-- Everything runs in one transaction and is rolled back.
--
-- Cast: A owns "Asha Family"; C is a plain member of it; B is an outsider.
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(16);

create schema tests;
grant usage on schema tests to anon, authenticated;

create function tests.login_as(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;

create function tests.id(p_name text) returns uuid language sql stable as $$
  select current_setting('test.' || p_name)::uuid
$$;

create function tests.today() returns date language sql stable as $$
  select (now() at time zone 'Asia/Kolkata')::date
$$;

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('11111111-1111-4111-8111-111111111111', 'asha@rozmarra.test',  '{"full_name":"Asha Khan"}',    'authenticated', 'authenticated'),
  ('22222222-2222-4222-8222-222222222222', 'bilal@rozmarra.test', '{"full_name":"Bilal Shaikh"}', 'authenticated', 'authenticated'),
  ('33333333-3333-4333-8333-333333333333', 'chand@rozmarra.test', '{"full_name":"Chand"}',        'authenticated', 'authenticated');

do $$ begin
  perform set_config('test.user_a', '11111111-1111-4111-8111-111111111111', true);
  perform set_config('test.user_b', '22222222-2222-4222-8222-222222222222', true);
  perform set_config('test.user_c', '33333333-3333-4333-8333-333333333333', true);
  perform set_config('test.cat_ration', (select id::text from public.categories where space_id is null and name = 'Ration / Groceries'), true);
  perform set_config('test.cat_dairy',  (select id::text from public.categories where space_id is null and name = 'Doodh & Dairy'), true);
  perform set_config('test.item_milk',  (select id::text from public.items where space_id is null and name = 'Milk packet'), true);
end $$;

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

select tests.login_as(tests.id('user_c'));
select public.join_space(current_setting('test.code_a'));

-- A: two bills today (one itemised), one yesterday. C: one price-missing bill today.
-- (Yesterday may fall in the previous month on the 1st; the assertions account for that.)
select tests.login_as(tests.id('user_a'));
select public.save_bill('a0000000-0000-4000-8000-000000000001', tests.id('space_a'), tests.today(), 7000,
  tests.id('cat_dairy'), 'upi', null,
  jsonb_build_array(jsonb_build_object('item_id', tests.id('item_milk'), 'qty', 2, 'unit', 'packet', 'price_paise', 6600)));
select public.save_bill('a0000000-0000-4000-8000-000000000002', tests.id('space_a'), tests.today(), 50000,
  tests.id('cat_ration'), 'cash', 'monthly ration');
select public.save_bill('a0000000-0000-4000-8000-000000000003', tests.id('space_a'), tests.today() - 1, 1200,
  tests.id('cat_dairy'));

select tests.login_as(tests.id('user_c'));
select public.save_bill('c0000000-0000-4000-8000-000000000001', tests.id('space_a'), tests.today(), null,
  tests.id('cat_dairy'), 'upi', null,
  jsonb_build_array(jsonb_build_object('item_id', tests.id('item_milk'), 'qty', 1, 'unit', 'packet', 'price_paise', null)));

-- -----------------------------------------------------------------------------
-- Feed shape and day totals (as A, the owner)
-- -----------------------------------------------------------------------------
select tests.login_as(tests.id('user_a'));

create temp table h as select public.space_history(tests.id('space_a'), tests.today()) as j;
grant select on h to authenticated;

select is((select j -> 'days' -> 0 ->> 'day' from h), tests.today()::text, 'newest day comes first');
select is((select (j -> 'days' -> 0 ->> 'total_paise')::bigint from h), 57000::bigint,
  'day total sums bills in SQL (price-missing counts as 0)');
select is((select (j -> 'days' -> 0 ->> 'bill_count')::int from h), 3, 'today has three bills');
select is((select (j -> 'days' -> 0 ->> 'price_missing_count')::int from h), 1, 'price-missing bills are counted');
-- (Bills in one test transaction share created_at, so in-day order can't be asserted here.)
select is(
  (select b ->> 'note' from h, jsonb_array_elements(j -> 'days' -> 0 -> 'bills') b
   where b ->> 'id' = 'a0000000-0000-4000-8000-000000000002'),
  'monthly ration', 'bill carries its note');
select is(
  (select jsonb_array_length(b -> 'items') from h, jsonb_array_elements(j -> 'days' -> 0 -> 'bills') b
   where b ->> 'id' = 'a0000000-0000-4000-8000-000000000001'),
  1, 'itemised bill carries its items');
select ok(
  (select bool_and((b ->> 'can_edit')::boolean) from h, jsonb_array_elements(j -> 'days' -> 0 -> 'bills') b),
  'owner can edit every bill, including the member''s');

-- -----------------------------------------------------------------------------
-- Filters
-- -----------------------------------------------------------------------------
select is(
  (select (public.space_history(tests.id('space_a'), tests.today(), tests.id('user_c')) ->> 'month_total_paise')::bigint),
  0::bigint, 'member filter: C only has a price-missing bill');
select is(
  (select jsonb_array_length(public.space_history(tests.id('space_a'), tests.today(), null, tests.id('cat_ration')) -> 'days')),
  1, 'category filter keeps only matching days');
select is(
  (select jsonb_array_length(public.space_history(tests.id('space_a'), tests.today(), null, tests.id('cat_ration')) -> 'categories')),
  2, 'filter chip categories ignore the active filter');

-- -----------------------------------------------------------------------------
-- Member C: can_edit only on own bills
-- -----------------------------------------------------------------------------
select tests.login_as(tests.id('user_c'));
select is(
  (select string_agg(b ->> 'id', ',' order by b ->> 'id')
   from jsonb_array_elements(public.space_history(tests.id('space_a'), tests.today()) -> 'days' -> 0 -> 'bills') b
   where (b ->> 'can_edit')::boolean),
  'c0000000-0000-4000-8000-000000000001', 'member can edit only their own bill');

-- -----------------------------------------------------------------------------
-- Outsider B sees nothing
-- -----------------------------------------------------------------------------
select tests.login_as(tests.id('user_b'));
select is((select public.space_history(tests.id('space_a'), tests.today()) -> 'days'), '[]'::jsonb,
  'outsider gets an empty feed for another space');
select is((select (public.space_history(tests.id('space_a'), tests.today()) ->> 'month_total_paise')::bigint), 0::bigint,
  'outsider gets a zero total for another space');

-- -----------------------------------------------------------------------------
-- Soft delete and restore (Undo)
-- -----------------------------------------------------------------------------
select tests.login_as(tests.id('user_a'));
update public.bills set deleted_at = now() where id = 'a0000000-0000-4000-8000-000000000002';
select is((select (public.space_history(tests.id('space_a'), tests.today()) -> 'days' -> 0 ->> 'bill_count')::int), 2,
  'soft-deleted bill disappears from the feed');
update public.bills set deleted_at = null where id = 'a0000000-0000-4000-8000-000000000002';
select is((select (public.space_history(tests.id('space_a'), tests.today()) -> 'days' -> 0 ->> 'bill_count')::int), 3,
  'restored bill comes back');

select tests.login_as(tests.id('user_c'));
update public.bills set deleted_at = now() where id = 'a0000000-0000-4000-8000-000000000002';
select tests.login_as(tests.id('user_a'));
select is((select (public.space_history(tests.id('space_a'), tests.today()) -> 'days' -> 0 ->> 'bill_count')::int), 3,
  'a member cannot delete someone else''s bill');

select * from finish();
rollback;
