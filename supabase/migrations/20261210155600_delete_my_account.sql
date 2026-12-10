-- =============================================================================
-- delete_my_account(): permanently deletes the caller's own account.
--
--   * Homes where the caller is the only member are deleted with everything in them.
--   * Homes with other members stay. The caller's bills stay too, without a name
--     (bills.added_by becomes null). If the caller was the only owner, the member
--     who joined first becomes the owner, so a home is never left without one.
--   * Deleting the auth user removes their email, name, sessions and memberships.
--
-- Takes no arguments: it can only ever delete the person calling it.
-- One transaction: either all of it happens or none of it.
-- =============================================================================
create function public.delete_my_account() returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid   uuid := auth.uid();
  v_space uuid;
begin
  if v_uid is null then
    raise exception 'Login required' using errcode = '42501';
  end if;

  -- Lock the homes first (always in the same order), so nobody can join or
  -- leave while we decide what happens to each one.
  perform 1
  from public.spaces s
  where s.id in (select m.space_id from public.space_members m where m.user_id = v_uid)
  order by s.id
  for update;

  for v_space in
    select m.space_id from public.space_members m where m.user_id = v_uid
  loop
    if not exists (
      select 1 from public.space_members m where m.space_id = v_space and m.user_id <> v_uid
    ) then
      -- Bills first: they hold categories and items with ON DELETE RESTRICT.
      delete from public.bills b where b.space_id = v_space;
      delete from public.spaces s where s.id = v_space;
    elsif not exists (
      select 1 from public.space_members m
      where m.space_id = v_space and m.user_id <> v_uid and m.role = 'owner'
    ) then
      update public.space_members m set role = 'owner'
      where m.space_id = v_space
        and m.user_id = (
          select o.user_id from public.space_members o
          where o.space_id = v_space and o.user_id <> v_uid
          order by o.joined_at, o.user_id
          limit 1
        );
    end if;
  end loop;

  delete from private.join_attempts a where a.user_id = v_uid;
  delete from auth.users u where u.id = v_uid;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
