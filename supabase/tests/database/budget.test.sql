-- =============================================================================
-- Monthly budget (pgTAP). Rolled back: leaves no data.
--   space_budgets: members read; only the owner writes, only this month's row;
--   off and on in one month stay one row; past months keep their budget.
--   get_budget: the month's budget and spending (deleted bills never count).
--   budget_alerts + cron functions: service_role only, each alert once a month.
--   space_members.budget_alerts: own row only; muted members get no push.
--
-- Cast: A owns "Asha Family", C joins it, B is an outsider with "Bilal Family".
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(42);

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
-- All budget rows of a space, read as admin (RLS can't hide them).
create function tests.budget_rows(p_space uuid) returns int
language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.space_budgets b where b.space_id = p_space
$$;
create function tests.budget_amount(p_space uuid, p_month date) returns bigint
language sql stable security definer set search_path = '' as $$
  select b.amount_paise from public.space_budgets b
  where b.space_id = p_space and b.effective_from = p_month
$$;
create function tests.budget(p_space uuid, p_month date) returns jsonb language sql stable as $$
  select public.get_budget(p_space, p_month)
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

-- Spending in A's home: this month ₹100 doodh + ₹50 (deleted) + ₹5,000 rent;
-- last month ₹1,000 doodh + ₹4,000 rent. B's home: ₹700 doodh this month.
select tests.login_as(tests.id('user_a'));
select public.save_bill('aaaaaaaa-0000-4000-8000-000000000001', tests.id('space_a'), tests.today(), 10000, tests.id('cat'));
select public.save_bill('aaaaaaaa-0000-4000-8000-000000000002', tests.id('space_a'), tests.today(), 5000, tests.id('cat'));
update public.bills set deleted_at = now() where id = 'aaaaaaaa-0000-4000-8000-000000000002';
select public.save_bill('aaaaaaaa-0000-4000-8000-000000000003', tests.id('space_a'), tests.month_start(0), 500000, tests.id('cat_rent'));
select public.save_bill('aaaaaaaa-0000-4000-8000-000000000004', tests.id('space_a'), tests.month_start(1), 100000, tests.id('cat'));
select public.save_bill('aaaaaaaa-0000-4000-8000-000000000005', tests.id('space_a'), tests.month_start(1), 400000, tests.id('cat_rent'));
select tests.login_as(tests.id('user_b'));
select public.save_bill('bbbbbbbb-0000-4000-8000-000000000001', tests.id('space_b'), tests.today(), 70000, tests.id('cat'));

-- 1. No budget yet ------------------------------------------------------------
select tests.login_as(tests.id('user_a'));
select is(tests.budget(tests.id('space_a'), tests.month_start(0)) -> 'amount_paise', 'null'::jsonb,
  'no budget: amount is null');
select is((tests.budget(tests.id('space_a'), tests.month_start(0)) ->> 'spent_variable_paise')::bigint, 10000::bigint,
  'day-to-day spent: rent and the deleted bill do not count');
select is((tests.budget(tests.id('space_a'), tests.month_start(0)) ->> 'spent_all_paise')::bigint, 510000::bigint,
  'all spent: rent counts, the deleted bill does not');
select is((tests.budget(tests.id('space_a'), tests.month_start(0)) ->> 'prev_variable_paise')::bigint, 100000::bigint,
  'last month, day-to-day');
select is((tests.budget(tests.id('space_a'), tests.month_start(0)) ->> 'prev_all_paise')::bigint, 500000::bigint,
  'last month, all');
select is((tests.budget(tests.id('space_a'), tests.month_start(0)) ->> 'prev_full')::boolean, true,
  'a bill on last month''s 1st makes it a full month');
select tests.login_as(tests.id('user_b'));
select is((tests.budget(tests.id('space_b'), tests.month_start(0)) ->> 'prev_full')::boolean, false,
  'a home made this month has no full last month');

-- 2. The owner sets it --------------------------------------------------------
select tests.login_as(tests.id('user_a'));
select lives_ok($$ select public.set_space_budget(tests.id('space_a'), false, 2000000) $$,
  'the owner sets a ₹20,000 budget');
select is(tests.budget_amount(tests.id('space_a'), tests.month_start(0)), 2000000::bigint,
  'it starts this IST month');
select is((select created_by from public.space_budgets where space_id = tests.id('space_a')), tests.id('user_a'),
  'created_by is the owner');
select is((tests.budget(tests.id('space_a'), tests.month_start(0)) ->> 'amount_paise')::bigint, 2000000::bigint,
  'get_budget returns it');

-- 3. A member reads, cannot write ---------------------------------------------
select tests.login_as(tests.id('user_c'));
select is((select count(*)::int from public.space_budgets where space_id = tests.id('space_a')), 1,
  'a member reads the budget');
select is((tests.budget(tests.id('space_a'), tests.month_start(0)) ->> 'amount_paise')::bigint, 2000000::bigint,
  'a member gets it from get_budget');
select throws_ok($$ select public.set_space_budget(tests.id('space_a'), false, 100) $$, '42501', null,
  'a member cannot set the budget');
select throws_ok($$ insert into public.space_budgets (space_id, amount_paise) values (tests.id('space_a'), 100) $$,
  '42501', null, 'a member cannot insert a budget row');
update public.space_budgets set amount_paise = 100 where space_id = tests.id('space_a');
select is(tests.budget_amount(tests.id('space_a'), tests.month_start(0)), 2000000::bigint,
  'a member''s update changes nothing');

-- 4. Another home sees and changes nothing -------------------------------------
select tests.login_as(tests.id('user_b'));
select is((select count(*)::int from public.space_budgets where space_id = tests.id('space_a')), 0,
  'an outsider reads nothing');
select throws_ok($$ select public.get_budget(tests.id('space_a'), tests.month_start(0)) $$, '42501', null,
  'an outsider cannot call get_budget on another home');
select throws_ok($$ select public.set_space_budget(tests.id('space_a'), false, 100) $$, '42501', null,
  'an outsider cannot set another home''s budget');
select throws_ok($$ insert into public.space_budgets (space_id, amount_paise) values (tests.id('space_a'), 100) $$,
  '42501', null, 'an outsider cannot insert into another home');
update public.space_budgets set amount_paise = 100 where space_id = tests.id('space_a');
select is(tests.budget_amount(tests.id('space_a'), tests.month_start(0)), 2000000::bigint,
  'an outsider''s update changes nothing');

select tests.login_as_anon();
select throws_ok($$ select count(*) from public.space_budgets $$, '42501', null, 'anon cannot read budgets');

-- 5. Off and on in one month: one row ------------------------------------------
select tests.login_as(tests.id('user_a'));
select public.set_space_budget(tests.id('space_a'), false, null);
select is(tests.budget(tests.id('space_a'), tests.month_start(0)) -> 'amount_paise', 'null'::jsonb,
  'off: no budget this month');
select public.set_space_budget(tests.id('space_a'), true, 1500000);
select is(tests.budget_rows(tests.id('space_a')), 1, 'off then on again: still one row');
select is((tests.budget(tests.id('space_a'), tests.month_start(0)) ->> 'amount_paise')::bigint, 1500000::bigint,
  'and the budget is on, at the new amount');
select is((tests.budget(tests.id('space_a'), tests.month_start(0)) ->> 'include_fixed')::boolean, true,
  'with "count monthly ones too"');
select throws_ok($$ select public.set_space_budget(tests.id('space_a'), false, 0) $$, '23514', null,
  'a zero budget is refused');

-- 6. Past months keep theirs ---------------------------------------------------
select tests.as_admin();
insert into public.space_budgets (space_id, amount_paise, effective_from)
values (tests.id('space_a'), 900000, tests.month_start(2));
select tests.login_as(tests.id('user_a'));
select is((tests.budget(tests.id('space_a'), tests.month_start(1)) ->> 'amount_paise')::bigint, 900000::bigint,
  'last month uses the budget from two months ago');
select is(tests.budget(tests.id('space_a'), tests.month_start(3)) -> 'amount_paise', 'null'::jsonb,
  'before any budget: none');
select throws_ok(
  format($$ update public.space_budgets set amount_paise = 1 where space_id = %L and effective_from = %L $$,
         tests.id('space_a'), tests.month_start(2)),
  '42501', null, 'the owner cannot change a past month''s budget');
select throws_ok(
  format($$ update public.space_budgets set include_fixed = false, effective_from = %L where space_id = %L and effective_from = %L $$,
         tests.month_start(1), tests.id('space_a'), tests.month_start(0)),
  '42501', null, 'nor move this month''s row to another month');
select public.set_space_budget(tests.id('space_a'), false, null);
select is((tests.budget(tests.id('space_a'), tests.month_start(1)) ->> 'amount_paise')::bigint, 900000::bigint,
  'switching off now leaves last month''s budget alone');
select public.set_space_budget(tests.id('space_a'), false, 2000000);

-- 7. Alerts: service_role only, each once a month ------------------------------
select tests.login_as(tests.id('user_a'));
select throws_ok($$ insert into public.budget_alerts (space_id, month, level) values (tests.id('space_a'), tests.month_start(0), '80') $$,
  '42501', null, 'a member cannot record an alert');
select throws_ok($$ select public.claim_budget_alerts(tests.id('space_a'), tests.month_start(0), array['80']) $$,
  '42501', null, 'nor call claim_budget_alerts');
select throws_ok($$ select * from public.budget_alert_candidates() $$, '42501', null,
  'nor read the cron''s candidates');

select tests.as_service();
select is((select c.spent_paise from public.budget_alert_candidates() c where c.space_id = tests.id('space_a')),
  10000::bigint, 'candidates: A''s day-to-day spending this month');
select is((select count(*)::int from public.budget_alert_candidates() c where c.space_id = tests.id('space_b')), 0,
  'a home without a budget is not a candidate');
select is(public.claim_budget_alerts(tests.id('space_a'), tests.month_start(0), array['80', 'pace']),
  array['80', 'pace'], 'first claim returns both levels');
select is(public.claim_budget_alerts(tests.id('space_a'), tests.month_start(0), array['80', '100']),
  array['100'], 'a second claim returns only the new one');
select is((select c.sent from public.budget_alert_candidates() c where c.space_id = tests.id('space_a')),
  array['100', '80', 'pace'], 'candidates know what went out');

-- 8. Budget alerts on/off per person ------------------------------------------
select tests.as_admin();
insert into public.push_subscriptions (user_id, endpoint, p256dh, auth) values
  (tests.id('user_a'), 'https://push.test/a', 'k', 'a'),
  (tests.id('user_c'), 'https://push.test/c', 'k', 'c'),
  (tests.id('user_b'), 'https://push.test/b', 'k', 'b');

select tests.login_as(tests.id('user_c'));
update public.space_members set budget_alerts = false
 where space_id = tests.id('space_a') and user_id = tests.id('user_c');
update public.space_members set budget_alerts = false
 where space_id = tests.id('space_a') and user_id = tests.id('user_a');
select is((select array_agg(budget_alerts order by role desc) from public.space_members where space_id = tests.id('space_a')),
  array[true, false], 'a member mutes their own budget alerts, not the owner''s');

select tests.as_service();
select is((select array_agg(t.endpoint) from public.budget_push_targets(tests.id('space_a')) t),
  array['https://push.test/a'], 'only members with alerts on, of this home, get the push');

select * from finish();
rollback;
