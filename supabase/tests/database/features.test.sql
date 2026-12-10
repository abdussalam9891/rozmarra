-- =============================================================================
-- Recurring bills + search tests (pgTAP). Rolled back: leaves no data.
-- A owns "Asha Family"; B is an outsider.
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(20);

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
  ('11111111-1111-4111-8111-111111111111', 'asha@rozmarra.test',  '{"full_name":"Asha Khan"}',    'authenticated', 'authenticated'),
  ('22222222-2222-4222-8222-222222222222', 'bilal@rozmarra.test', '{"full_name":"Bilal Shaikh"}', 'authenticated', 'authenticated');

do $$ begin
  perform set_config('test.user_a', '11111111-1111-4111-8111-111111111111', true);
  perform set_config('test.user_b', '22222222-2222-4222-8222-222222222222', true);
  perform set_config('test.cat_rent', (select id::text from public.categories where space_id is null and name = 'Rent / EMI'), true);
  perform set_config('test.cat_dairy', (select id::text from public.categories where space_id is null and name = 'Doodh & Dairy'), true);
  perform set_config('test.item_milk', (select id::text from public.items where space_id is null and name = 'Milk packet'), true);
end $$;

select tests.login_as(tests.id('user_a'));
do $$ declare s public.spaces; begin
  select * into s from public.create_space('Asha Family');
  perform set_config('test.space_a', s.id::text, true);
end $$;

-- Recurring: rent on the 1st, starting two months ago (so 3 bills are due).
insert into public.recurring_bills (space_id, category_id, total_paise, note, day_of_month)
values (tests.id('space_a'), tests.id('cat_rent'), 1500000, 'Flat rent', 1);
select tests.login_as(tests.id('user_a'));
do $$ begin
  -- starts_on is not client-writable; move it back as the table owner for the test.
  perform set_config('role', 'postgres', true);
  update public.recurring_bills
    set starts_on = (date_trunc('month', (now() at time zone 'Asia/Kolkata')) - interval '2 months')::date
    where space_id = current_setting('test.space_a')::uuid;
end $$;
select tests.login_as(tests.id('user_a'));

select is(public.post_due_recurring(tests.id('space_a')), 3, 'catches up: one rent bill per month so far');
select is(public.post_due_recurring(tests.id('space_a')), 0, 'running it again creates nothing (idempotent)');
select is((select count(*)::int from public.bills where space_id = tests.id('space_a') and recurring_id is not null), 3,
  'exactly 3 recurring bills exist');
select ok((select bool_and(added_by = tests.id('user_a')) from public.bills where recurring_id is not null),
  'recurring bills are credited to whoever set up the rule');

select tests.login_as(tests.id('user_b'));
select throws_ok($$ select public.post_due_recurring(tests.id('space_a')) $$, '42501', null,
  'an outsider cannot trigger another space''s recurring bills');
select is((select count(*)::int from public.recurring_bills where space_id = tests.id('space_a')), 0,
  'an outsider cannot read another space''s recurring rules');
select throws_ok($$ insert into public.recurring_bills (space_id, category_id, total_paise, day_of_month)
                   values (tests.id('space_a'), tests.id('cat_rent'), 100, 5) $$,
  '42501', null, 'an outsider cannot add a recurring rule to another space');

-- Search ----------------------------------------------------------------------
select tests.login_as(tests.id('user_a'));
select public.save_bill('aaaaaaaa-0000-4000-8000-0000000000aa', tests.id('space_a'),
  (now() at time zone 'Asia/Kolkata')::date, 7000, tests.id('cat_dairy'), 'upi', 'Sharma dairy',
  jsonb_build_array(jsonb_build_object('item_id', tests.id('item_milk'), 'qty', 2, 'unit', 'packet', 'price_paise', 7000)));

select is(jsonb_array_length(public.space_search(tests.id('space_a'), 'milk') -> 'days'), 1,
  'search finds a bill by item name');
select is((public.space_search(tests.id('space_a'), 'SHARMA') -> 'month_total_paise')::bigint, 7000::bigint,
  'search matches the note, ignoring case');
select is((public.space_search(tests.id('space_a'), 'rent') -> 'month_total_paise')::bigint, 4500000::bigint,
  'search matches the category name');
select is(jsonb_array_length(public.space_search(tests.id('space_a'), '%') -> 'days'), 0,
  'a bare % is treated as text, not a wildcard');
select is(jsonb_array_length(public.space_search(tests.id('space_a'), 'दूध') -> 'days'), 0,
  'a translated name alone does not match the stored one');
select is((public.space_search(tests.id('space_a'), 'दूध', array['Milk packet']) -> 'month_total_paise')::bigint, 7000::bigint,
  'a built-in item is found by the stored name the app passes');

select tests.login_as(tests.id('user_b'));
select is(jsonb_array_length(public.space_search(tests.id('space_a'), 'milk') -> 'days'), 0,
  'an outsider finds nothing in another space');
select is(jsonb_array_length(public.space_search(tests.id('space_a'), 'दूध', array['Milk packet']) -> 'days'), 0,
  'passing names does not get an outsider in either');

-- Reminders --------------------------------------------------------------------
select tests.login_as(tests.id('user_a'));
insert into public.push_subscriptions (endpoint, p256dh, auth)
values ('https://push.example/a', 'p256-a', 'auth-a');
select tests.login_as(tests.id('user_b'));
insert into public.push_subscriptions (endpoint, p256dh, auth)
values ('https://push.example/b', 'p256-b', 'auth-b');
select is((select count(*)::int from public.push_subscriptions), 1,
  'a user sees only their own push subscriptions');
select throws_ok($$ insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
                   values (tests.id('user_a'), 'https://push.example/x', 'k', 'a') $$,
  '42501', null, 'a user cannot subscribe someone else');
select throws_ok($$ select * from public.reminder_targets() $$, '42501', null,
  'app users cannot list reminder targets');

select set_config('role', 'service_role', true);
select is((select count(*)::int from public.reminder_targets() where endpoint = 'https://push.example/a'), 0,
  'someone who logged today gets no reminder');
select is((select count(*)::int from public.reminder_targets() where endpoint = 'https://push.example/b'), 1,
  'someone who logged nothing today gets one');

select * from finish();
rollback;
