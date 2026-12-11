-- =============================================================================
-- Daily AI limit tests (pgTAP): consume_ai_parse(). Rolled back: leaves no data.
-- A and B are unrelated users.
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(15);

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
  ('22222222-2222-4222-8222-222222222222', 'bilal@rozmarra.test', '{"full_name":"Bilal Shaikh"}', 'authenticated', 'authenticated');
do $$ begin
  perform set_config('test.user_a', '11111111-1111-4111-8111-111111111111', true);
  perform set_config('test.user_b', '22222222-2222-4222-8222-222222222222', true);
end $$;

-- Anon and signed-out callers -------------------------------------------------
select tests.login_as_anon();
select throws_ok($$ select public.consume_ai_parse() $$, '42501', null, 'anon cannot use the AI limit RPC');
select set_config('role', 'authenticated', true);
select set_config('request.jwt.claims', '', true);
select throws_ok($$ select public.consume_ai_parse() $$, '42501', 'Login required', 'no user id, no AI');

-- The limit --------------------------------------------------------------------
select tests.login_as(tests.id('user_a'));
select is(public.consume_ai_parse(), 29, 'the first use leaves 29');
select is(public.consume_ai_parse(), 28, 'the second leaves 28');
do $$ begin
  for i in 1..27 loop perform public.consume_ai_parse(); end loop;
end $$;
select is(public.consume_ai_parse(), 0, 'the 30th use is allowed and leaves 0');
select throws_ok($$ select public.consume_ai_parse() $$, '42501', 'Daily AI limit reached', 'the 31st is refused');
select throws_ok($$ select public.consume_ai_parse() $$, '42501', 'Daily AI limit reached', 'and it stays refused');

-- Per user ----------------------------------------------------------------------
select tests.login_as(tests.id('user_b'));
select is(public.consume_ai_parse(), 29, 'B still has a full day: A used up only A''s');
select throws_ok($$ select * from private.ai_parse_usage $$, '42501', null, 'users cannot read the usage table');
select throws_ok($$ delete from private.ai_parse_usage $$, '42501', null, 'users cannot reset their usage');
select throws_ok($$ insert into private.ai_parse_usage values (tests.id('user_a'), current_date, 30) $$,
  '42501', null, 'users cannot use up someone else''s day');

select tests.as_admin();
select is((select used from private.ai_parse_usage where user_id = tests.id('user_a')), 30, 'refused calls are not counted');
select is((select day from private.ai_parse_usage where user_id = tests.id('user_a')),
  (now() at time zone 'Asia/Kolkata')::date, 'the day is the IST day');

-- A new day -----------------------------------------------------------------------
update private.ai_parse_usage set day = day - 1 where user_id = tests.id('user_a');
select tests.login_as(tests.id('user_a'));
select is(public.consume_ai_parse(), 29, 'a new day starts again at 30');

-- Deleting the account --------------------------------------------------------------
select tests.as_admin();
delete from auth.users where id = tests.id('user_a');
select is((select count(*)::int from private.ai_parse_usage where user_id = tests.id('user_a')), 0,
  'usage goes with the account');

select * from finish();
rollback;
