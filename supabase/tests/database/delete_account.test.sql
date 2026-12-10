-- =============================================================================
-- delete_my_account() tests (pgTAP). One transaction, rolled back.
--
-- Cast:
--   A (Asha)  owner of "Shared", and alone in "Solo"
--   B (Bilal) joined Shared first, C (Chand) joined later
--   D (Dina)  alone in "Other": must never be touched
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(21);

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

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('11111111-1111-4111-8111-111111111111', 'asha@rozmarra.test',  '{}', 'authenticated', 'authenticated'),
  ('22222222-2222-4222-8222-222222222222', 'bilal@rozmarra.test', '{}', 'authenticated', 'authenticated'),
  ('33333333-3333-4333-8333-333333333333', 'chand@rozmarra.test', '{}', 'authenticated', 'authenticated'),
  ('44444444-4444-4444-8444-444444444444', 'dina@rozmarra.test',  '{}', 'authenticated', 'authenticated');

do $$ begin
  perform set_config('test.user_a', '11111111-1111-4111-8111-111111111111', true);
  perform set_config('test.user_b', '22222222-2222-4222-8222-222222222222', true);
  perform set_config('test.user_c', '33333333-3333-4333-8333-333333333333', true);
  perform set_config('test.user_d', '44444444-4444-4444-8444-444444444444', true);
  perform set_config('test.cat', (select id::text from public.categories where space_id is null and name = 'Ration / Groceries'), true);
end $$;

select tests.login_as(tests.id('user_a'));
do $$ declare s public.spaces; begin
  select * into s from public.create_space('Shared');
  perform set_config('test.shared', s.id::text, true);
  perform set_config('test.code', s.invite_code, true);
  select * into s from public.create_space('Solo');
  perform set_config('test.solo', s.id::text, true);
end $$;
-- Solo has its own category and item, used by a bill: the awkward case for foreign keys.
insert into public.categories (space_id, name) values (tests.id('solo'), 'Solo category');
insert into public.items (id, space_id, name, category_id)
  select 'a0a0a0a0-0000-4000-8000-000000000001', tests.id('solo'), 'Solo item', c.id
  from public.categories c where c.space_id = tests.id('solo');
do $$ begin
  perform public.save_bill('b0b0b0b0-0000-4000-8000-000000000001', tests.id('solo'), date '2026-12-01', 5000,
    (select id from public.categories where space_id = tests.id('solo')), 'upi', null,
    '[{"item_id":"a0a0a0a0-0000-4000-8000-000000000001","qty":1}]');
  perform public.save_bill('b0b0b0b0-0000-4000-8000-000000000002', tests.id('shared'), date '2026-12-01', 7000, tests.id('cat'));
end $$;

select tests.login_as(tests.id('user_b'));
do $$ begin perform public.join_space(current_setting('test.code')); end $$;
select tests.login_as(tests.id('user_c'));
do $$ begin
  perform public.join_space(current_setting('test.code'));
  perform public.save_bill('b0b0b0b0-0000-4000-8000-000000000003', tests.id('shared'), date '2026-12-01', 9000, tests.id('cat'));
end $$;
select tests.login_as(tests.id('user_d'));
do $$ declare s public.spaces; begin
  select * into s from public.create_space('Other');
  perform set_config('test.other', s.id::text, true);
  perform public.save_bill('b0b0b0b0-0000-4000-8000-000000000004', s.id, date '2026-12-01', 3000, tests.id('cat'));
end $$;
reset role;
-- now() is frozen inside a transaction, so set the joining order by hand.
update public.space_members set joined_at = now() + interval '1 hour'  where user_id = tests.id('user_b');
update public.space_members set joined_at = now() + interval '2 hours' where user_id = tests.id('user_c');
insert into private.join_attempts (user_id) values (tests.id('user_a'));

-- Who may call it
select ok(not has_function_privilege('anon', 'public.delete_my_account()', 'execute'), 'anon cannot call it');
select set_config('request.jwt.claims', '{}', true);
select throws_ok($$ select public.delete_my_account() $$, '42501', null, 'needs a logged-in user');

-- A (the only owner of Shared, alone in Solo) deletes her account
select tests.login_as(tests.id('user_a'));
select lives_ok($$ select public.delete_my_account() $$, 'A deletes her account');
reset role;
select is((select count(*)::int from auth.users where id = tests.id('user_a')), 0, 'the login is gone');
select is((select count(*)::int from public.space_members where user_id = tests.id('user_a')), 0, 'her memberships are gone');
select is((select count(*)::int from private.join_attempts where user_id = tests.id('user_a')), 0, 'her join attempts are gone');
select is((select count(*)::int from public.spaces where id = tests.id('solo')), 0, 'the home she was alone in is gone');
select is((select count(*)::int from public.bills where space_id = tests.id('solo')), 0, 'its bills are gone');
select is((select count(*)::int from public.categories where space_id = tests.id('solo')), 0, 'its categories are gone');
select is((select count(*)::int from public.items where space_id = tests.id('solo')), 0, 'its items are gone');
select is((select count(*)::int from public.spaces where id = tests.id('shared')), 1, 'the shared home stays');
select is((select total_paise from public.bills where id = 'b0b0b0b0-0000-4000-8000-000000000002'), 7000::bigint, 'her bill there stays');
select is((select added_by from public.bills where id = 'b0b0b0b0-0000-4000-8000-000000000002'), null::uuid, 'without her name');
select is((select role from public.space_members where space_id = tests.id('shared') and user_id = tests.id('user_b')), 'owner', 'the first to join becomes owner');
select is((select role from public.space_members where space_id = tests.id('shared') and user_id = tests.id('user_c')), 'member', 'the other stays a member');

-- C (a plain member) deletes: B stays owner
select tests.login_as(tests.id('user_c'));
select lives_ok($$ select public.delete_my_account() $$, 'a plain member deletes their account');
reset role;
select is((select count(*)::int from public.space_members where space_id = tests.id('shared')), 1, 'only B is left');

-- B is now alone in Shared, so it goes too
select tests.login_as(tests.id('user_b'));
select lives_ok($$ select public.delete_my_account() $$, 'the last member deletes their account');
reset role;
select is((select count(*)::int from public.spaces where id = tests.id('shared')), 0, 'the now empty home is gone');

-- D was never involved
select is((select count(*)::int from auth.users where id = tests.id('user_d')), 1, 'D''s login is untouched');
select is((select count(*)::int from public.bills where space_id = tests.id('other')), 1, 'D''s home and bill are untouched');

select * from finish();
rollback;
