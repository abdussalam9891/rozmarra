-- =============================================================================
-- Audit fixes round 1 (pgTAP). Rolled back: leaves no data.
-- F-04 once-per-month recurring, F-16 starts_on, F-03 insert-only replays,
-- F-33 future dates, F-02 push endpoint takeover.
-- A owns "Asha Family"; B is in another home.
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(29);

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
create function tests.month_start(p_months_back int) returns date language sql stable as $$
  select (date_trunc('month', tests.today()::timestamp) - make_interval(months => p_months_back))::date
$$;
grant execute on all functions in schema tests to authenticated;

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('11111111-1111-4111-8111-111111111111', 'asha@rozmarra.test',  '{"full_name":"Asha Khan"}',    'authenticated', 'authenticated'),
  ('22222222-2222-4222-8222-222222222222', 'bilal@rozmarra.test', '{"full_name":"Bilal Shaikh"}', 'authenticated', 'authenticated');

do $$ begin
  perform set_config('test.user_a', '11111111-1111-4111-8111-111111111111', true);
  perform set_config('test.user_b', '22222222-2222-4222-8222-222222222222', true);
  perform set_config('test.cat_rent', (select id::text from public.categories where space_id is null and name = 'Rent / EMI'), true);
  perform set_config('test.cat_dairy', (select id::text from public.categories where space_id is null and name = 'Doodh & Dairy'), true);
end $$;

select tests.login_as(tests.id('user_a'));
do $$ declare s public.spaces; begin
  select * into s from public.create_space('Asha Family');
  perform set_config('test.space_a', s.id::text, true);
end $$;

-- ---------------------------------------------------------------------------
-- F-04: EMI on the 1st (always due, whatever day the test runs), from 2 months ago.
-- ---------------------------------------------------------------------------
insert into public.recurring_bills (space_id, category_id, total_paise, note, day_of_month)
values (tests.id('space_a'), tests.id('cat_rent'), 990000, 'EMI', 1);
do $$ begin
  perform set_config('test.rule_emi', (select id::text from public.recurring_bills where note = 'EMI'), true);
  perform set_config('role', 'postgres', true);  -- starts_on in the past: table owner only
  update public.recurring_bills set starts_on = tests.month_start(2) where id = current_setting('test.rule_emi')::uuid;
end $$;
select tests.login_as(tests.id('user_a'));

select is(public.post_due_recurring(tests.id('space_a')), 3, 'EMI: one bill for each of the 3 months');

-- A normal edit in History: last month's EMI moved from the 1st to the 2nd (same id).
do $$ declare b public.bills; begin
  select * into b from public.bills
   where recurring_id = current_setting('test.rule_emi')::uuid and spent_on = tests.month_start(1);
  perform public.save_bill(b.id, b.space_id, tests.month_start(1) + 1, b.total_paise, b.category_id);
end $$;
select is((select count(*)::int from public.bills
           where recurring_id = tests.id('rule_emi') and spent_on = tests.month_start(1) + 1), 1,
  'the auto bill''s date was edited');
select is(public.post_due_recurring(tests.id('space_a')), 0,
  'editing an auto bill''s date does not make the next run post that month again');

-- An auto bill moves freely inside its month, but not to another month.
do $$ begin
  perform set_config('test.emi_last', (select id::text from public.bills
    where recurring_id = current_setting('test.rule_emi')::uuid and spent_on = tests.month_start(1) + 1), true);
end $$;
select lives_ok(
  format($$ select public.save_bill(%L, %L, %L, 990000, %L) $$,
         tests.id('emi_last'), tests.id('space_a'), tests.month_start(1) + 9, tests.id('cat_rent')),
  'an auto bill can move to another day of the same month');
select throws_ok(
  format($$ select public.save_bill(%L, %L, %L, 990000, %L) $$,
         tests.id('emi_last'), tests.id('space_a'), tests.month_start(2) + 9, tests.id('cat_rent')),
  '23514', 'auto bill cannot move to another month', 'an auto bill cannot move to another month (save_bill)');
select throws_ok(
  format($$ update public.bills set spent_on = %L where id = %L $$, tests.month_start(0), tests.id('emi_last')),
  '23514', 'auto bill cannot move to another month', '... nor by a direct update');

-- Deleted month stays skipped.
update public.bills set deleted_at = now()
 where recurring_id = tests.id('rule_emi') and spent_on = tests.month_start(2);
select is(public.post_due_recurring(tests.id('space_a')), 0, 'a deleted auto bill is not posted again');

-- Rule day changed 1 -> 2: no month posted twice.
update public.recurring_bills set day_of_month = 2 where id = tests.id('rule_emi');
select is(public.post_due_recurring(tests.id('space_a')), 0, 'changing the rule''s day posts nothing again');
select is((select count(*)::int from public.bills where recurring_id = tests.id('rule_emi')), 3,
  'still exactly one EMI per month');

-- Rule that started mid-month 2 months ago: that first month had no bill (day 1 < start).
insert into public.recurring_bills (space_id, category_id, total_paise, note, day_of_month)
values (tests.id('space_a'), tests.id('cat_rent'), 50000, 'Fees', 1);
do $$ begin
  perform set_config('test.rule_fees', (select id::text from public.recurring_bills where note = 'Fees'), true);
  perform set_config('role', 'postgres', true);
  update public.recurring_bills set starts_on = tests.month_start(2) + 14 where id = current_setting('test.rule_fees')::uuid;
end $$;
select tests.login_as(tests.id('user_a'));
select is(public.post_due_recurring(tests.id('space_a')), 2, 'Fees: the 2 months after it started');
update public.recurring_bills set day_of_month = 28 where id = tests.id('rule_fees');
select is((select starts_on from public.recurring_bills where id = tests.id('rule_fees')), tests.month_start(0),
  'a changed day applies from this month on');
select is(public.post_due_recurring(tests.id('space_a')), 0,
  'changing the day does not back-post the month before the rule''s first bill');

-- The index itself refuses a second bill of the same rule in one month (clients
-- can't write recurring_id at all, so this runs as the table owner).
select set_config('role', 'postgres', true);
select throws_ok(
  format($$ insert into public.bills (space_id, spent_on, total_paise, category_id, recurring_id)
            values (%L, %L, 990000, %L, %L) $$,
         tests.id('space_a'), tests.month_start(1) + 9, tests.id('cat_rent'), tests.id('rule_emi')),
  '23505', null, 'a second bill of one rule in the same month is refused');
select tests.login_as(tests.id('user_a'));

-- ---------------------------------------------------------------------------
-- F-16: starts_on on insert = today (default) or the 1st of this month only.
-- ---------------------------------------------------------------------------
select lives_ok(
  format($$ insert into public.recurring_bills (space_id, category_id, total_paise, note, day_of_month, starts_on)
            values (%L, %L, 1500000, 'Rent', 1, %L) $$,
         tests.id('space_a'), tests.id('cat_rent'), tests.month_start(0)),
  'a new rule may start on the 1st of this month');
select is(public.post_due_recurring(tests.id('space_a')), 1,
  'so this month''s bill is posted even though its day passed');
select throws_ok(
  format($$ insert into public.recurring_bills (space_id, category_id, total_paise, day_of_month, starts_on)
            values (%L, %L, 100, 1, %L) $$,
         tests.id('space_a'), tests.id('cat_rent'), tests.month_start(1)),
  '22023', null, 'a rule cannot start in an earlier month (no back-posting)');
select throws_ok(
  format($$ insert into public.recurring_bills (space_id, category_id, total_paise, day_of_month, starts_on)
            values (%L, %L, 100, 1, %L) $$,
         tests.id('space_a'), tests.id('cat_rent'), tests.today() + 1),
  '22023', null, 'a rule cannot start in the future');

-- ---------------------------------------------------------------------------
-- F-33: spent_on at most tomorrow (IST).
-- ---------------------------------------------------------------------------
select lives_ok(
  format($$ select public.save_bill(gen_random_uuid(), %L, %L, 7000, %L) $$,
         tests.id('space_a'), tests.today() + 1, tests.id('cat_dairy')),
  'tomorrow is accepted');
select throws_ok(
  format($$ select public.save_bill(gen_random_uuid(), %L, %L, 7000, %L) $$,
         tests.id('space_a'), tests.today() + 2, tests.id('cat_dairy')),
  '22023', null, 'the day after tomorrow is refused');
select throws_ok(
  format($$ select public.save_bill(gen_random_uuid(), %L, '2099-01-01', 7000, %L) $$,
         tests.id('space_a'), tests.id('cat_dairy')),
  '22023', null, '2099 is refused');
select throws_ok(
  format($$ update public.bills set spent_on = '2099-01-01' where id = %L $$, tests.id('emi_last')),
  '22023', null, 'a direct update to a far-future date is refused too (trigger, not only save_bill)');

-- ---------------------------------------------------------------------------
-- F-03: a late offline replay (insert-only) never overwrites what's on the server.
-- ---------------------------------------------------------------------------
do $$ begin perform set_config('test.slow', '33333333-3333-4333-8333-333333333333', true); end $$;
-- The slow save landed (₹271), then it was edited in History (₹999).
select public.save_bill(tests.id('slow'), tests.id('space_a'), tests.today(), 27100, tests.id('cat_dairy'));
select public.save_bill(tests.id('slow'), tests.id('space_a'), tests.today(), 99900, tests.id('cat_dairy'));
select is(
  public.save_bill(tests.id('slow'), tests.id('space_a'), tests.today(), 27100, tests.id('cat_dairy'),
                   p_insert_only => true),
  tests.id('slow'), 'the queued replay succeeds (the bill is there)');
select is((select total_paise from public.bills where id = tests.id('slow')), 99900::bigint,
  'and keeps the newer edit');

update public.bills set deleted_at = now() where id = tests.id('slow');
select public.save_bill(tests.id('slow'), tests.id('space_a'), tests.today(), 27100, tests.id('cat_dairy'),
                        p_insert_only => true);
select ok((select deleted_at is not null from public.bills where id = tests.id('slow')),
  'a replay does not bring back a bill that was deleted (Undo)');

select public.save_bill('44444444-4444-4444-8444-444444444444', tests.id('space_a'), tests.today(), 5000,
                        tests.id('cat_dairy'), p_insert_only => true);
select is((select total_paise from public.bills where id = '44444444-4444-4444-8444-444444444444'), 5000::bigint,
  'a replay of a bill that never landed saves it');

-- ---------------------------------------------------------------------------
-- F-02: B can take over the endpoint A left behind on a shared phone.
-- ---------------------------------------------------------------------------
select public.save_push_subscription('https://push.example/shared', 'k1', 'a1', 'english');
select tests.login_as(tests.id('user_b'));
select lives_ok($$ select public.save_push_subscription('https://push.example/shared', 'k2', 'a2', 'hindi') $$,
  'the next person on the phone can turn reminders on');
select is((select count(*)::int from public.push_subscriptions where endpoint = 'https://push.example/shared'), 1,
  'the phone''s row is now theirs');
select tests.login_as(tests.id('user_a'));
select is((select count(*)::int from public.push_subscriptions where endpoint = 'https://push.example/shared'), 0,
  'and the previous person no longer gets reminders there');

select function_returns('public', 'save_push_subscription', array['text', 'text', 'text', 'text'], 'void',
  'the takeover returns nothing (nothing about the previous owner)');

select * from finish();
rollback;
