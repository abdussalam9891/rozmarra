-- =============================================================================
-- Monthly budget.
--   space_budgets: one row per (space, category, month it starts). The budget
--     for a month is the row with the latest effective_from <= that month, so a
--     change only counts from the current month on and never rewrites the past.
--     amount_paise null = "off from this month". category_id is null for the
--     whole home; it is there so per-category limits can come later (no UI yet).
--     Members read; only the owner writes, and only the current month's row.
--   budget_alerts: which alert (80% / 100% / pace) went out for which month,
--     so the 8 pm cron sends each one once. Written by service_role only.
--   space_members.budget_alerts: per person and home, mutes budget pushes only
--     (the daily reminder and the in-app banner stay).
--   get_budget(): the month's budget and spending, aggregated in SQL; the
--     maths (remaining, per day, alerts) is lib/budget.ts.
-- =============================================================================

create table public.space_budgets (
  id             uuid primary key default gen_random_uuid(),
  space_id       uuid not null references public.spaces (id) on delete cascade,
  -- Reserved for per-category limits. Null = the whole home.
  category_id    uuid references public.categories (id) on delete cascade,
  -- Null = budget switched off from effective_from on.
  amount_paise   bigint check (amount_paise is null or amount_paise between 1 and 10000000000),
  include_fixed  boolean not null default false,
  -- First day of an IST month. Set by the trigger for app writes.
  effective_from date not null
                 default (date_trunc('month', (now() at time zone 'Asia/Kolkata')))::date
                 check (extract(day from effective_from) = 1),
  created_by     uuid default auth.uid() references auth.users (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
-- Off and on again in one month updates the same row.
create unique index space_budgets_month_key
  on public.space_budgets (space_id, category_id, effective_from) nulls not distinct;
create index space_budgets_category_id_idx on public.space_budgets (category_id);

create function private.space_budgets_before_write() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_month date := (date_trunc('month', (now() at time zone 'Asia/Kolkata')))::date;
  v_cat_space uuid;
begin
  if tg_op = 'INSERT' then
    -- App writes always start this month; only admin/service (tests, fixes) can backdate.
    if (select auth.uid()) is not null then
      new.effective_from := v_month;
      new.created_by := (select auth.uid());
    end if;
    new.created_at := now();
  else
    if new.space_id is distinct from old.space_id
       or new.category_id is distinct from old.category_id
       or new.effective_from is distinct from old.effective_from
       or new.created_at is distinct from old.created_at
       or (new.created_by is distinct from old.created_by and new.created_by is not null) then
      raise exception 'space_id, category_id, effective_from, created_by and created_at cannot be changed'
        using errcode = '42501';
    end if;
    if (select auth.uid()) is not null and old.effective_from <> v_month then
      raise exception 'a past month''s budget cannot be changed' using errcode = '42501';
    end if;
  end if;
  new.updated_at := now();

  if new.category_id is not null then
    select c.space_id into v_cat_space from public.categories c where c.id = new.category_id;
    if v_cat_space is not null and v_cat_space <> new.space_id then
      raise exception 'category belongs to another space' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.space_budgets_before_write() from public;

create trigger space_budgets_before_write
  before insert or update on public.space_budgets
  for each row execute function private.space_budgets_before_write();

alter table public.space_budgets enable row level security;
revoke all on public.space_budgets from anon, authenticated;
grant select on public.space_budgets to authenticated;
grant insert (space_id, amount_paise, include_fixed) on public.space_budgets to authenticated;
grant update (amount_paise, include_fixed)           on public.space_budgets to authenticated;
-- No DELETE: "off" is a row, so past months keep their budget.

create policy "members read space budgets" on public.space_budgets
  for select to authenticated
  using (private.is_space_member(space_id));

create policy "owners add space budgets" on public.space_budgets
  for insert to authenticated
  with check (private.is_space_owner(space_id));

create policy "owners edit space budgets" on public.space_budgets
  for update to authenticated
  using (private.is_space_owner(space_id))
  with check (private.is_space_owner(space_id));

-- -----------------------------------------------------------------------------
-- budget_alerts: one row per alert that went out.
-- -----------------------------------------------------------------------------
create table public.budget_alerts (
  space_id uuid not null references public.spaces (id) on delete cascade,
  month    date not null check (extract(day from month) = 1),
  level    text not null check (level in ('80', '100', 'pace')),
  sent_at  timestamptz not null default now(),
  primary key (space_id, month, level)
);

alter table public.budget_alerts enable row level security;
revoke all on public.budget_alerts from anon, authenticated;
grant select on public.budget_alerts to authenticated;
create policy "members read space budget alerts" on public.budget_alerts
  for select to authenticated
  using (private.is_space_member(space_id));

-- -----------------------------------------------------------------------------
-- Per person, per home: "Budget alerts" on/off (push only).
-- The existing "users update their own display name" policy covers own-row updates.
-- -----------------------------------------------------------------------------
alter table public.space_members add column budget_alerts boolean not null default true;
grant update (budget_alerts) on public.space_members to authenticated;

-- -----------------------------------------------------------------------------
-- set_space_budget: the owner sets (or, without an amount, switches off) the budget
-- from this IST month on. One row per month: a second change updates it.
-- SECURITY INVOKER, so RLS decides who may.
-- -----------------------------------------------------------------------------
create function public.set_space_budget(p_space_id uuid, p_include_fixed boolean, p_amount_paise bigint default null)
returns public.space_budgets
language plpgsql volatile security invoker set search_path = '' as $$
declare
  v_row public.space_budgets;
begin
  if not private.is_space_owner(p_space_id) then
    raise exception 'Only the owner can change the budget' using errcode = '42501';
  end if;
  insert into public.space_budgets (space_id, amount_paise, include_fixed)
  values (p_space_id, p_amount_paise, coalesce(p_include_fixed, false))
  on conflict (space_id, category_id, effective_from)
  do update set amount_paise = excluded.amount_paise, include_fixed = excluded.include_fixed
  returning * into v_row;
  return v_row;
end;
$$;
revoke all on function public.set_space_budget(uuid, boolean, bigint) from public, anon;
grant execute on function public.set_space_budget(uuid, boolean, bigint) to authenticated;

-- -----------------------------------------------------------------------------
-- get_budget: a month's budget (null amount = none or off) and its spending,
-- plus last month's, for the suggested amount. Deleted bills never count.
--   prev_full: the home was there for all of last month (created, or first
--   bill, on or before its 1st), so last month's total means something.
-- -----------------------------------------------------------------------------
create function public.get_budget(p_space_id uuid, p_month date)
returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare
  v_start date := date_trunc('month', p_month)::date;
  v_end   date := (date_trunc('month', p_month) + interval '1 month')::date;
  v_prev  date := (date_trunc('month', p_month) - interval '1 month')::date;
  v_budget public.space_budgets;
  v_since date;
  v_result jsonb;
begin
  if p_month is null then
    raise exception 'p_month is required' using errcode = '22023';
  end if;
  if not private.is_space_member(p_space_id) then
    raise exception 'Not a member of this space' using errcode = '42501';
  end if;

  select * into v_budget
  from public.space_budgets sb
  where sb.space_id = p_space_id and sb.category_id is null and sb.effective_from <= v_start
  order by sb.effective_from desc
  limit 1;

  select least(
           (select (s.created_at at time zone 'Asia/Kolkata')::date from public.spaces s where s.id = p_space_id),
           (select min(b.spent_on) from public.bills b where b.space_id = p_space_id and b.deleted_at is null)
         ) into v_since;

  with b as (
    select bl.total_paise, bl.spent_on >= v_start as is_current, c.is_fixed
    from public.bills bl
    join public.categories c on c.id = bl.category_id
    where bl.space_id = p_space_id
      and bl.deleted_at is null
      and bl.spent_on >= v_prev
      and bl.spent_on < v_end
  )
  select jsonb_build_object(
    'month',                to_char(v_start, 'YYYY-MM'),
    'amount_paise',         v_budget.amount_paise,
    'include_fixed',        coalesce(v_budget.include_fixed, false),
    'effective_from',       to_char(v_budget.effective_from, 'YYYY-MM'),
    'spent_variable_paise', coalesce(sum(b.total_paise) filter (where b.is_current and not b.is_fixed), 0)::bigint,
    'spent_all_paise',      coalesce(sum(b.total_paise) filter (where b.is_current), 0)::bigint,
    'prev_variable_paise',  coalesce(sum(b.total_paise) filter (where not b.is_current and not b.is_fixed), 0)::bigint,
    'prev_all_paise',       coalesce(sum(b.total_paise) filter (where not b.is_current), 0)::bigint,
    'prev_full',            coalesce(v_since <= v_prev, false)
  ) into v_result
  from b;

  return v_result;
end;
$$;
revoke all on function public.get_budget(uuid, date) from public, anon;
grant execute on function public.get_budget(uuid, date) to authenticated;

-- -----------------------------------------------------------------------------
-- For the 8 pm cron (service_role only).
-- -----------------------------------------------------------------------------

-- Every home with a budget on this IST month: what it is, what's spent, what went out.
create function public.budget_alert_candidates()
returns table (space_id uuid, month date, amount_paise bigint, spent_paise bigint, sent text[])
language sql stable security definer set search_path = '' as $$
  with m as (
    select (date_trunc('month', (now() at time zone 'Asia/Kolkata')))::date as start
  ),
  latest as (
    select distinct on (sb.space_id) sb.space_id, sb.amount_paise, sb.include_fixed
    from public.space_budgets sb, m
    where sb.category_id is null and sb.effective_from <= m.start
    order by sb.space_id, sb.effective_from desc
  )
  select l.space_id, m.start, l.amount_paise,
         coalesce((
           select sum(b.total_paise)
           from public.bills b
           join public.categories c on c.id = b.category_id
           where b.space_id = l.space_id
             and b.deleted_at is null
             and b.spent_on >= m.start
             and b.spent_on < (m.start + interval '1 month')::date
             and (l.include_fixed or not c.is_fixed)
         ), 0)::bigint,
         coalesce((
           select array_agg(a.level order by a.level)
           from public.budget_alerts a
           where a.space_id = l.space_id and a.month = m.start
         ), '{}')
  from latest l, m
  where l.amount_paise is not null;
$$;

-- Records alerts as sent; returns only the ones that weren't already.
create function public.claim_budget_alerts(p_space_id uuid, p_month date, p_levels text[])
returns text[]
language sql volatile security definer set search_path = '' as $$
  with ins as (
    insert into public.budget_alerts (space_id, month, level)
    select p_space_id, p_month, l from unnest(p_levels) l
    on conflict do nothing
    returning level
  )
  select coalesce(array_agg(level), '{}') from ins;
$$;

-- The phones of this home's members who keep budget alerts on.
create function public.budget_push_targets(p_space_id uuid)
returns table (id uuid, endpoint text, p256dh text, auth text, lang text)
language sql stable security definer set search_path = '' as $$
  select s.id, s.endpoint, s.p256dh, s.auth, s.lang
  from public.push_subscriptions s
  join public.space_members m on m.user_id = s.user_id
  where m.space_id = p_space_id and m.budget_alerts;
$$;

revoke all on function public.budget_alert_candidates() from public, anon, authenticated;
revoke all on function public.claim_budget_alerts(uuid, date, text[]) from public, anon, authenticated;
revoke all on function public.budget_push_targets(uuid) from public, anon, authenticated;
grant execute on function public.budget_alert_candidates() to service_role;
grant execute on function public.claim_budget_alerts(uuid, date, text[]) to service_role;
grant execute on function public.budget_push_targets(uuid) to service_role;
grant select, insert on public.budget_alerts to service_role;
