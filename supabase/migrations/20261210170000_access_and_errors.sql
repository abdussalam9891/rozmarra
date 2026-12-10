-- =============================================================================
-- Access management (audit S1). Account deletion is in 20261210155600.
--   remove_member(space, user)   owner removes someone from the space
--   leave_space(space)           a member leaves; an owner hands over or, if
--                                alone, the space is deleted with its bills
--   rotate_invite_code(space)    owner gets a fresh code; the old one stops working
-- All SECURITY DEFINER with search_path = '' and an explicit owner/self check,
-- like create_space/join_space. Clients still have no INSERT/DELETE grants.
-- =============================================================================

-- Owner hand-over: the longest-standing other member becomes owner.
create function private.hand_over_or_delete(p_space_id uuid, p_leaving uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_next uuid;
begin
  select m.user_id into v_next
  from public.space_members m
  where m.space_id = p_space_id and m.user_id <> p_leaving
  order by m.joined_at, m.user_id
  limit 1;

  if v_next is null then
    -- Last person out: delete the space. Bills go first: bill_items -> items and
    -- bills -> categories are ON DELETE RESTRICT, so the space cascade alone
    -- could trip over rows it hasn't deleted yet.
    delete from public.bills b where b.space_id = p_space_id;
    delete from public.spaces s where s.id = p_space_id;
  else
    update public.space_members set role = 'owner'
    where space_id = p_space_id and user_id = v_next;
    delete from public.space_members
    where space_id = p_space_id and user_id = p_leaving;
  end if;
end;
$$;
revoke all on function private.hand_over_or_delete(uuid, uuid) from public;

create function public.remove_member(p_space_id uuid, p_user_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Login required' using errcode = '42501';
  end if;
  if not private.is_space_owner(p_space_id) then
    raise exception 'Only the owner can remove members' using errcode = '42501';
  end if;
  if p_user_id = v_uid then
    raise exception 'Use leave_space to leave your own space' using errcode = '22023';
  end if;
  delete from public.space_members
  where space_id = p_space_id and user_id = p_user_id;
  if not found then
    raise exception 'Not a member of this space' using errcode = '22023';
  end if;
end;
$$;

create function public.leave_space(p_space_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid  uuid := auth.uid();
  v_role text;
begin
  if v_uid is null then
    raise exception 'Login required' using errcode = '42501';
  end if;
  select m.role into v_role from public.space_members m
  where m.space_id = p_space_id and m.user_id = v_uid;
  if v_role is null then
    raise exception 'Not a member of this space' using errcode = '42501';
  end if;

  if v_role = 'owner' then
    perform private.hand_over_or_delete(p_space_id, v_uid);
  else
    delete from public.space_members where space_id = p_space_id and user_id = v_uid;
  end if;
end;
$$;

create function public.rotate_invite_code(p_space_id uuid) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_code text;
begin
  if auth.uid() is null then
    raise exception 'Login required' using errcode = '42501';
  end if;
  if not private.is_space_owner(p_space_id) then
    raise exception 'Only the owner can change the invite code' using errcode = '42501';
  end if;
  for attempt in 1..10 loop
    begin
      update public.spaces set invite_code = private.generate_invite_code()
      where id = p_space_id
      returning invite_code into v_code;
      return v_code;
    exception when unique_violation then
      if attempt = 10 then raise; end if;
    end;
  end loop;
  return v_code;
end;
$$;


revoke all on function public.remove_member(uuid, uuid) from public, anon;
revoke all on function public.leave_space(uuid) from public, anon;
revoke all on function public.rotate_invite_code(uuid) from public, anon;
grant execute on function public.remove_member(uuid, uuid) to authenticated;
grant execute on function public.leave_space(uuid) to authenticated;
grant execute on function public.rotate_invite_code(uuid) to authenticated;

-- Failures from the app (audit: no error monitoring). Insert-only for clients
-- through log_client_error(); nobody can read it except the dashboard.
create table private.app_errors (
  id         bigint generated always as identity primary key,
  user_id    uuid,
  where_     text not null check (char_length(where_) <= 80),
  message    text not null check (char_length(message) <= 500),
  created_at timestamptz not null default now()
);
create index app_errors_created_at_idx on private.app_errors (created_at desc);
revoke all on private.app_errors from public, anon, authenticated;

create function public.log_app_error(p_where text, p_message text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if auth.uid() is null then return; end if;
  -- At most 30 per user per hour, so a loop on one phone can't flood it.
  if (select count(*) from private.app_errors e
      where e.user_id = auth.uid() and e.created_at > now() - interval '1 hour') >= 30 then
    return;
  end if;
  insert into private.app_errors (user_id, where_, message)
  values (auth.uid(), left(coalesce(p_where, '?'), 80), left(coalesce(p_message, '?'), 500));
end;
$$;
revoke all on function public.log_app_error(text, text) from public, anon;
grant execute on function public.log_app_error(text, text) to authenticated;
