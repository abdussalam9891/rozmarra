-- =============================================================================
-- Recently deleted + 30-day purge (pgTAP). Rolled back: leaves no data.
--   space_deleted_bills: only members see their space's deleted bills, last
--   30 days, newest deletion first. Restore: only adder or owner, own space.
--   purge_deleted_bills: service_role only; removes only rows deleted more
--   than 30 days ago, in batches; a purged auto bill is not posted again.
--
-- Cast: A owns "Asha Family", C joins it, B is an outsider with "Bilal Family".
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(30);

create schema tests;
grant usage on schema tests to anon, authenticated, service_role;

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

create function tests.as_service() returns void language plpgsql as $$
begin
  perform set_config('role', 'service_role', true);
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
end $$;

create function tests.as_admin() returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
end $$;

create function tests.id(p_name text) returns uuid language sql stable as $$
  select current_setting('test.' || p_name)::uuid
$$;
create function tests.today() returns date language sql stable as $$
  select (now() at time zone 'Asia/Kolkata')::date
$$;
create function tests.month_start(p_months_back int) returns date language sql stable as $$
  select (date_trunc('month', tests.today()::timestamp) - make_interval(months => p_months_back))::date
$$;
-- Ids of the space's deleted bills as the current user sees them, in list order.
create function tests.deleted_ids(p_space uuid) returns uuid[] language sql stable as $$
  select coalesce(array_agg(d.id), '{}') from public.space_deleted_bills(p_space) d
$$;
-- deleted_at of a bill, read as admin (RLS can't hide it).
create function tests.deleted_at(p_bill uuid) returns timestamptz
language sql stable security definer set search_path = '' as $$
  select b.deleted_at from public.bills b where b.id = p_bill
$$;
grant execute on all functions in schema tests to anon, authenticated, service_role;

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('11111111-1111-4111-8111-111111111111', 'asha@rozmarra.test',  '{"full_name":"Asha Khan"}',    'authenticated', 'authenticated'),
  ('22222222-2222-4222-8222-222222222222', 'bilal@rozmarra.test', '{"full_name":"Bilal Shaikh"}', 'authenticated', 'authenticated'),
  ('33333333-3333-4333-8333-333333333333', 'chand@rozmarra.test', '{}',                           'authenticated', 'authenticated');

do $$ begin
  perform set_config('test.user_a', '11111111-1111-4111-8111-111111111111', true);
  perform set_config('test.user_b', '22222222-2222-4222-8222-222222222222', true);
  perform set_config('test.user_c', '33333333-3333-4333-8333-333333333333', true);
  perform set_config('test.cat', (select id::text from public.categories where space_id is null and name = 'Doodh & Dairy'), true);
  perform set_config('test.cat_rent', (select id::text from public.categories where space_id is null and name = 'Rent / EMI'), true);
  perform set_config('test.item', (select id::text from public.items where space_id is null order by sort_order, name limit 1), true);
  perform set_config('test.item_name', (select name from public.items where space_id is null order by sort_order, name limit 1), true);
end $$;

-- Bills: a1 (A, with an item), a2 (A), c1 (C) in A's home; b1 in B's home.
select tests.login_as(tests.id('user_a'));
do $$ declare s public.spaces; begin
  select * into s from public.create_space('Asha Family');
  perform set_config('test.space_a', s.id::text, true);
  perform set_config('test.code_a', s.invite_code, true);
end $$;
select public.save_bill('aaaaaaaa-0000-4000-8000-000000000001', tests.id('space_a'), tests.today(), 7000,
  tests.id('cat'), 'upi', null,
  jsonb_build_array(jsonb_build_object('item_id', tests.id('item'), 'qty', 1, 'unit', 'pcs', 'price_paise', 7000)));
select public.save_bill('aaaaaaaa-0000-4000-8000-000000000002', tests.id('space_a'), tests.today(), 2000, tests.id('cat'));

select tests.login_as(tests.id('user_b'));
do $$ declare s public.spaces; begin
  select * into s from public.create_space('Bilal Family');
  perform set_config('test.space_b', s.id::text, true);
end $$;
select public.save_bill('bbbbbbbb-0000-4000-8000-000000000001', tests.id('space_b'), tests.today(), 5000, tests.id('cat'));

select tests.login_as(tests.id('user_c'));
select public.join_space(current_setting('test.code_a'));
select public.save_bill('cccccccc-0000-4000-8000-000000000001', tests.id('space_a'), tests.today(), 3000, tests.id('cat'));

-- Deletions: a1 an hour ago, c1 now (newest), a2 40 days ago (outside the list).
select tests.login_as(tests.id('user_a'));
update public.bills set deleted_at = now() - interval '1 hour' where id = 'aaaaaaaa-0000-4000-8000-000000000001';
update public.bills set deleted_at = now() - interval '40 days' where id = 'aaaaaaaa-0000-4000-8000-000000000002';
select tests.login_as(tests.id('user_c'));
update public.bills set deleted_at = now() where id = 'cccccccc-0000-4000-8000-000000000001';
select tests.login_as(tests.id('user_b'));
update public.bills set deleted_at = now() where id = 'bbbbbbbb-0000-4000-8000-000000000001';

-- 1. Who sees the list --------------------------------------------------------
select tests.login_as(tests.id('user_a'));
select is(tests.deleted_ids(tests.id('space_a')),
  array['cccccccc-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001']::uuid[],
  'owner: last 30 days only, newest deletion first');
select is((select d.item_names from public.space_deleted_bills(tests.id('space_a')) d
           where d.id = 'aaaaaaaa-0000-4000-8000-000000000001'),
  array[current_setting('test.item_name')], 'items of a deleted bill are listed');
select is((select d.added_by_name from public.space_deleted_bills(tests.id('space_a')) d
           where d.id = 'cccccccc-0000-4000-8000-000000000001'),
  (select display_name from public.space_members
    where space_id = tests.id('space_a') and user_id = tests.id('user_c')),
  'who logged it is named');
select is((select bool_and(d.can_restore) from public.space_deleted_bills(tests.id('space_a')) d), true,
  'the owner can restore every bill');

select tests.login_as(tests.id('user_c'));
select is(tests.deleted_ids(tests.id('space_a')),
  array['cccccccc-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001']::uuid[],
  'a member sees the same list');
select is((select array_agg(d.can_restore order by d.deleted_at desc) from public.space_deleted_bills(tests.id('space_a')) d),
  array[true, false], 'a member can restore only their own bills');

select tests.login_as(tests.id('user_b'));
select is(tests.deleted_ids(tests.id('space_a')), '{}'::uuid[],
  'an outsider sees nothing of another home');
select is(tests.deleted_ids(tests.id('space_b')), array['bbbbbbbb-0000-4000-8000-000000000001']::uuid[],
  'the outsider sees their own home''s deleted bill');

select tests.login_as_anon();
select throws_ok($$ select * from public.space_deleted_bills(tests.id('space_a')) $$,
  '42501', null, 'signed out: cannot call it');

-- 2. Who can restore ----------------------------------------------------------
select tests.login_as(tests.id('user_b'));
update public.bills set deleted_at = null where id = 'aaaaaaaa-0000-4000-8000-000000000001';
select isnt(tests.deleted_at('aaaaaaaa-0000-4000-8000-000000000001'), null,
  'an outsider cannot restore another home''s bill');

select tests.login_as(tests.id('user_c'));
update public.bills set deleted_at = null where id = 'aaaaaaaa-0000-4000-8000-000000000001';
select isnt(tests.deleted_at('aaaaaaaa-0000-4000-8000-000000000001'), null,
  'a member cannot restore someone else''s bill');
update public.bills set deleted_at = null where id = 'cccccccc-0000-4000-8000-000000000001';
select is(tests.deleted_at('cccccccc-0000-4000-8000-000000000001'), null,
  'a member restores their own bill');

select tests.login_as(tests.id('user_a'));
update public.bills set deleted_at = null where id = 'aaaaaaaa-0000-4000-8000-000000000001';
select is(tests.deleted_at('aaaaaaaa-0000-4000-8000-000000000001'), null, 'the adder restores');
select is(tests.deleted_ids(tests.id('space_a')), '{}'::uuid[], 'restored bills leave the list');
select is((select count(*)::int from public.bill_items where bill_id = 'aaaaaaaa-0000-4000-8000-000000000001'), 1,
  'a restored bill keeps its items');

-- 3. Who can purge ------------------------------------------------------------
select tests.login_as(tests.id('user_a'));
select throws_ok($$ select public.purge_deleted_bills(500) $$, '42501', null, 'a signed-in user cannot purge');
select tests.login_as_anon();
select throws_ok($$ select public.purge_deleted_bills(500) $$, '42501', null, 'signed out: cannot purge');

-- 4. What the purge removes ---------------------------------------------------
-- a2 (deleted 40 days ago, above) back to a normal bill that was never deleted.
select tests.as_admin();
update public.bills set deleted_at = null where id = 'aaaaaaaa-0000-4000-8000-000000000002';
-- Start from a clean slate (other test data in this database); rolled back anyway.
select tests.as_service();
do $$ begin while public.purge_deleted_bills(5000) > 0 loop end loop; end $$;

select tests.as_admin();
-- a1 deleted 31 days ago (with an item), c1 29 days ago, b1 exactly 30 days minus a minute ago.
update public.bills set deleted_at = now() - interval '31 days' where id = 'aaaaaaaa-0000-4000-8000-000000000001';
update public.bills set deleted_at = now() - interval '29 days' where id = 'cccccccc-0000-4000-8000-000000000001';
update public.bills set deleted_at = now() - interval '30 days' + interval '1 minute' where id = 'bbbbbbbb-0000-4000-8000-000000000001';

select tests.as_service();
select throws_ok($$ select public.purge_deleted_bills(0) $$, '22023', null, 'the batch size is checked');
select is(public.purge_deleted_bills(500), 1, 'one bill was deleted more than 30 days ago');
select tests.as_admin();
select is((select count(*)::int from public.bills where id = 'aaaaaaaa-0000-4000-8000-000000000001'), 0,
  'the >30-day-old deleted bill is gone');
select is((select count(*)::int from public.bill_items where bill_id = 'aaaaaaaa-0000-4000-8000-000000000001'), 0,
  'its items are gone too');
select is((select count(*)::int from public.bills
           where id in ('cccccccc-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000001')), 2,
  'bills deleted 30 days ago or less stay');
select is((select count(*)::int from public.bills where id = 'aaaaaaaa-0000-4000-8000-000000000002'), 1,
  'a bill that is not deleted stays');

-- 5. Batches ------------------------------------------------------------------
select tests.login_as(tests.id('user_a'));
select public.save_bill(('dddddddd-0000-4000-8000-00000000000' || n)::uuid, tests.id('space_a'), tests.today(), 100 * n, tests.id('cat'))
  from generate_series(1, 3) n;
select tests.as_admin();
update public.bills set deleted_at = now() - interval '45 days' where id::text like 'dddddddd-%';
select tests.as_service();
select is(public.purge_deleted_bills(2), 2, 'a batch removes at most its limit');
select is(public.purge_deleted_bills(2), 1, 'the next batch removes the rest');
select is(public.purge_deleted_bills(2), 0, 'then nothing is left');

-- 6. A purged auto bill is not posted again ----------------------------------
select tests.login_as(tests.id('user_a'));
insert into public.recurring_bills (space_id, category_id, total_paise, note, day_of_month)
values (tests.id('space_a'), tests.id('cat_rent'), 1500000, 'Rent', 1);
do $$ begin
  perform set_config('test.rule', (select id::text from public.recurring_bills where note = 'Rent'
                                     and space_id = current_setting('test.space_a')::uuid), true);
  perform set_config('role', 'postgres', true);  -- starts_on in the past: table owner only
  update public.recurring_bills set starts_on = tests.month_start(1) where id = current_setting('test.rule')::uuid;
end $$;
select tests.login_as(tests.id('user_a'));
select is(public.post_due_recurring(tests.id('space_a')), 2, 'rent: last month and this month');

-- Last month's rent deleted 31 days ago, then purged.
select tests.as_admin();
update public.bills set deleted_at = now() - interval '31 days'
 where recurring_id = tests.id('rule') and spent_on = tests.month_start(1);
select tests.as_service();
select is(public.purge_deleted_bills(500), 1, 'the deleted rent bill is purged');

select tests.login_as(tests.id('user_a'));
select is(public.post_due_recurring(tests.id('space_a')), 0, 'the next run does not post it again');
select is((select count(*)::int from public.bills
           where recurring_id = tests.id('rule') and spent_on = tests.month_start(1)), 0,
  'last month stays without its rent bill');

select * from finish();
rollback;
