-- =============================================================================
-- Access management + account deletion tests (pgTAP)
--   remove_member, leave_space, rotate_invite_code
-- Runs in one transaction and rolls back: no data is left behind.
--
-- Cast: A owns "Asha Family", C joins it, B is an outsider with "Bilal Family".
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(19);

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

create function tests.as_admin() returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
end $$;

create function tests.id(p_name text) returns uuid language sql stable as $$
  select current_setting('test.' || p_name)::uuid
$$;

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('11111111-1111-4111-8111-111111111111', 'asha@rozmarra.test',  '{"full_name":"Asha Khan"}',    'authenticated', 'authenticated'),
  ('22222222-2222-4222-8222-222222222222', 'bilal@rozmarra.test', '{"full_name":"Bilal Shaikh"}', 'authenticated', 'authenticated'),
  ('33333333-3333-4333-8333-333333333333', 'chand@rozmarra.test', '{}',                           'authenticated', 'authenticated');

do $$ begin
  perform set_config('test.user_a', '11111111-1111-4111-8111-111111111111', true);
  perform set_config('test.user_b', '22222222-2222-4222-8222-222222222222', true);
  perform set_config('test.user_c', '33333333-3333-4333-8333-333333333333', true);
  perform set_config('test.cat', (select id::text from public.categories where space_id is null and name = 'Doodh & Dairy'), true);
end $$;

select tests.login_as(tests.id('user_a'));
do $$ declare s public.spaces; begin
  select * into s from public.create_space('Asha Family');
  perform set_config('test.space_a', s.id::text, true);
  perform set_config('test.code_a', s.invite_code, true);
end $$;
select public.save_bill('aaaaaaaa-0000-4000-8000-000000000001', tests.id('space_a'),
  (now() at time zone 'Asia/Kolkata')::date, 7000, tests.id('cat'));

select tests.login_as(tests.id('user_b'));
do $$ declare s public.spaces; begin
  select * into s from public.create_space('Bilal Family');
  perform set_config('test.space_b', s.id::text, true);
end $$;
select public.save_bill('bbbbbbbb-0000-4000-8000-000000000001', tests.id('space_b'),
  (now() at time zone 'Asia/Kolkata')::date, 5000, tests.id('cat'));

select tests.login_as(tests.id('user_c'));
select public.join_space(current_setting('test.code_a'));
select public.save_bill('cccccccc-0000-4000-8000-000000000001', tests.id('space_a'),
  (now() at time zone 'Asia/Kolkata')::date, 3000, tests.id('cat'));

-- 1. Only the owner manages access -------------------------------------------
select throws_ok($$ select public.remove_member(tests.id('space_a'), tests.id('user_a')) $$,
  '42501', null, 'a plain member cannot remove anyone');
select throws_ok($$ select public.rotate_invite_code(tests.id('space_a')) $$,
  '42501', null, 'a plain member cannot change the invite code');

select tests.login_as(tests.id('user_b'));
select throws_ok($$ select public.remove_member(tests.id('space_a'), tests.id('user_c')) $$,
  '42501', null, 'an outsider cannot remove members of another space');
select throws_ok($$ select public.rotate_invite_code(tests.id('space_a')) $$,
  '42501', null, 'an outsider cannot change another space''s code');
select throws_ok($$ select public.leave_space(tests.id('space_a')) $$,
  '42501', null, 'an outsider cannot "leave" a space they are not in');


-- 2. Rotating the invite code ------------------------------------------------
select tests.login_as(tests.id('user_a'));
select throws_ok($$ select public.remove_member(tests.id('space_a'), tests.id('user_a')) $$,
  '22023', null, 'the owner cannot remove themself (leave_space instead)');
do $$ begin perform set_config('test.code_a2', public.rotate_invite_code(tests.id('space_a')), true); end $$;
select isnt(current_setting('test.code_a2'), current_setting('test.code_a'), 'rotate gives a new code');

select tests.login_as(tests.id('user_b'));
select ok((select id from public.join_space(current_setting('test.code_a'))) is null,
  'the old code no longer works');

-- 3. Removing a member -------------------------------------------------------
select tests.login_as(tests.id('user_a'));
select lives_ok($$ select public.remove_member(tests.id('space_a'), tests.id('user_c')) $$,
  'the owner removes C');

select tests.login_as(tests.id('user_c'));
select is((select count(*)::int from public.bills where space_id = tests.id('space_a')), 0,
  'a removed member can no longer read the space''s bills');
select is((select count(*)::int from public.spaces where id = tests.id('space_a')), 0,
  'a removed member can no longer see the space');

select tests.login_as(tests.id('user_a'));
select is((select count(*)::int from public.bills where id = 'cccccccc-0000-4000-8000-000000000001'), 1,
  'bills C added stay in the family history');

-- 4. Leaving -----------------------------------------------------------------
select tests.login_as(tests.id('user_c'));
select public.join_space(current_setting('test.code_a2'));
select lives_ok($$ select public.leave_space(tests.id('space_a')) $$, 'a member can leave');
select is((select count(*)::int from public.space_members where space_id = tests.id('space_a')), 0,
  'after leaving, C sees no memberships of that space');

select public.join_space(current_setting('test.code_a2'));
select tests.login_as(tests.id('user_a'));
select lives_ok($$ select public.leave_space(tests.id('space_a')) $$, 'the owner can leave a shared space');

select tests.login_as(tests.id('user_c'));
select is((select role from public.space_members where space_id = tests.id('space_a') and user_id = tests.id('user_c')), 'owner',
  'ownership passes to the remaining member');
select is((select count(*)::int from public.bills where space_id = tests.id('space_a')), 2,
  'the space and its bills survive the owner leaving');

select tests.login_as(tests.id('user_b'));
select lives_ok($$ select public.leave_space(tests.id('space_b')) $$, 'the last member can leave');
select tests.as_admin();
select is((select count(*)::int from public.spaces where id = tests.id('space_b')), 0,
  'the last member leaving deletes the space');

select * from finish();
rollback;
