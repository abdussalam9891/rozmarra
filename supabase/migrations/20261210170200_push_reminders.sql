-- =============================================================================
-- Daily "aaj ka kharcha likha?" reminder (web push).
--   push_subscriptions: one row per phone/browser a user turned reminders on in.
--   Users manage only their own rows (RLS). The endpoint is unique.
--   reminder_targets(): subscriptions of users who logged nothing today (IST)
--   in any of their spaces. Callable by service_role only (the Vercel cron).
-- =============================================================================

create table public.push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint   text not null unique check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  p256dh     text not null check (char_length(p256dh) <= 200),
  auth       text not null check (char_length(auth) <= 100),
  lang       text not null default 'hinglish' check (lang in ('hinglish', 'english')),
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;
grant select, delete on public.push_subscriptions to authenticated;
grant insert (endpoint, p256dh, auth, lang) on public.push_subscriptions to authenticated;
grant update (p256dh, auth, lang) on public.push_subscriptions to authenticated;

create policy "users read own subscriptions" on public.push_subscriptions
  for select to authenticated using (user_id = (select auth.uid()));
create policy "users add own subscriptions" on public.push_subscriptions
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "users update own subscriptions" on public.push_subscriptions
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "users remove own subscriptions" on public.push_subscriptions
  for delete to authenticated using (user_id = (select auth.uid()));

create function public.reminder_targets()
returns table (id uuid, endpoint text, p256dh text, auth text, lang text)
language sql stable security definer set search_path = '' as $$
  select s.id, s.endpoint, s.p256dh, s.auth, s.lang
  from public.push_subscriptions s
  where not exists (
    select 1 from public.bills b
    where b.added_by = s.user_id
      and b.deleted_at is null
      and b.spent_on = (now() at time zone 'Asia/Kolkata')::date
  );
$$;
revoke all on function public.reminder_targets() from public, anon, authenticated;
grant execute on function public.reminder_targets() to service_role;
