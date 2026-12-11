-- =============================================================================
-- "Likh ke daalo": at most 30 AI readings per user per day (IST).
--   private.ai_parse_usage   one row per user per day, only a count. What was
--                            typed is never stored.
--   consume_ai_parse()       uses one up and returns how many are left today;
--                            raises 42501 once the 30 are gone.
-- The count is always the caller's own (auth.uid()); there is no user argument.
-- =============================================================================
create table private.ai_parse_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day     date not null,
  used    int  not null check (used between 1 and 30),
  primary key (user_id, day)
);
-- No policies on purpose: only consume_ai_parse() (its owner) touches this table.
alter table private.ai_parse_usage enable row level security;
revoke all on private.ai_parse_usage from public, anon, authenticated;

create function public.consume_ai_parse() returns int
language plpgsql volatile security definer set search_path = '' as $$
declare
  c_limit constant int := 30;
  v_uid  uuid := auth.uid();
  v_day  date := (now() at time zone 'Asia/Kolkata')::date;
  v_used int;
begin
  if v_uid is null then
    raise exception 'Login required' using errcode = '42501';
  end if;

  -- One statement, so two taps at once can't both take the last one.
  insert into private.ai_parse_usage as u (user_id, day, used)
  values (v_uid, v_day, 1)
  on conflict (user_id, day) do update set used = u.used + 1 where u.used < c_limit
  returning u.used into v_used;

  if v_used is null then
    raise exception 'Daily AI limit reached' using errcode = '42501';
  end if;

  return c_limit - v_used;
end;
$$;
revoke all on function public.consume_ai_parse() from public, anon;
grant execute on function public.consume_ai_parse() to authenticated;
