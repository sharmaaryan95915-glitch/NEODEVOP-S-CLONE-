-- =============================================================================
-- Pay&Serve LDP CRM — administrative operations
-- Every write in Phase 1 is one of these functions. Each runs as a single
-- transaction, checks the caller's role in the database, validates input and
-- writes an audit log row. Direct table writes are not granted to API roles.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Internal helpers (not callable through the API)
-- ---------------------------------------------------------------------------
create or replace function public._assert_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only an active Admin can perform this action'
      using errcode = '42501';
  end if;
end;
$$;

create or replace function public._audit(
  p_action text, p_entity_type text, p_entity_id uuid, p_details jsonb default '{}'::jsonb
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values ((select auth.uid()), p_action, p_entity_type, p_entity_id, coalesce(p_details, '{}'::jsonb));
$$;

create or replace function public._clean_name(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(regexp_replace(btrim(coalesce(p, '')), '\s+', ' ', 'g'), '')
$$;

-- Close the open reporting line of a telecaller, if any
create or replace function public._end_manager_assignment(p_telecaller uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old uuid;
begin
  update public.manager_assignments
     set ended_at = now(), ended_by = (select auth.uid())
   where telecaller_id = p_telecaller and ended_at is null
  returning manager_id into v_old;
  return v_old;
end;
$$;

-- Point a telecaller at a manager (or at nobody), keeping history.
-- Returns true when something changed.
create or replace function public._set_manager_assignment(p_telecaller uuid, p_manager uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current uuid;
begin
  select manager_id into v_current
    from public.manager_assignments
   where telecaller_id = p_telecaller and ended_at is null;

  if v_current is not distinct from p_manager then
    return false;
  end if;

  perform public._end_manager_assignment(p_telecaller);

  if p_manager is not null then
    insert into public.manager_assignments (telecaller_id, manager_id, assigned_by)
    values (p_telecaller, p_manager, (select auth.uid()));
  end if;
  return true;
end;
$$;

-- Move a telecaller into a team (or out of every team), keeping history.
-- Returns the previous team id.
create or replace function public._set_team_membership(p_profile uuid, p_team uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current uuid;
begin
  select team_id into v_current
    from public.team_memberships
   where profile_id = p_profile and ended_at is null;

  if v_current is not distinct from p_team then
    return v_current;
  end if;

  update public.team_memberships
     set ended_at = now(), ended_by = (select auth.uid())
   where profile_id = p_profile and ended_at is null;

  if p_team is not null then
    insert into public.team_memberships (team_id, profile_id, assigned_by)
    values (p_team, p_profile, (select auth.uid()));
  end if;
  return v_current;
end;
$$;

create or replace function public._active_admin_count()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int from public.profiles where role = 'admin' and is_active
$$;

-- A sales manager still responsible for teams or people cannot be demoted
-- or deactivated until those are handed to someone else.
create or replace function public._assert_manager_unassigned(p_manager uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.teams where manager_id = p_manager) then
    raise exception 'This Sales Manager still leads a team. Assign the team to another manager first.'
      using errcode = 'check_violation';
  end if;
  if exists (select 1 from public.manager_assignments where manager_id = p_manager and ended_at is null) then
    raise exception 'Telecallers still report to this Sales Manager. Reassign them first.'
      using errcode = 'check_violation';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Employees
-- ---------------------------------------------------------------------------

-- Creates the profile for an auth user the server has just created with the
-- service role. Called with the Admin's own session, so the role check and the
-- audit actor are the Admin.
create or replace function public.admin_register_employee(
  p_user_id    uuid,
  p_full_name  text,
  p_mobile     text,
  p_role       public.app_role,
  p_manager_id uuid default null,
  p_team_id    uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name    text := public._clean_name(p_full_name);
  v_manager uuid := p_manager_id;
begin
  perform public._assert_admin();

  if not exists (select 1 from auth.users where id = p_user_id) then
    raise exception 'Login account not found' using errcode = 'no_data_found';
  end if;
  if exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'This login account already has an employee profile' using errcode = 'unique_violation';
  end if;
  if v_name is null then
    raise exception 'Full name is required' using errcode = 'check_violation';
  end if;
  if p_role <> 'telecaller' and (p_manager_id is not null or p_team_id is not null) then
    raise exception 'Only Telecallers can be given a reporting manager or a team at creation. Assign Sales Managers to teams from Team Management.'
      using errcode = 'check_violation';
  end if;

  insert into public.profiles (id, full_name, mobile, role, created_by)
  values (p_user_id, v_name, btrim(p_mobile), p_role, (select auth.uid()));

  if p_team_id is not null then
    perform public._set_team_membership(p_user_id, p_team_id);
    if v_manager is null then
      select manager_id into v_manager from public.teams where id = p_team_id;
    end if;
  end if;

  if v_manager is not null then
    perform public._set_manager_assignment(p_user_id, v_manager);
  end if;

  perform public._audit('employee.created', 'profile', p_user_id, jsonb_build_object(
    'full_name', v_name, 'mobile', btrim(p_mobile), 'role', p_role,
    'team_id', p_team_id, 'manager_id', v_manager
  ));

  return p_user_id;
end;
$$;

create or replace function public.admin_update_employee(
  p_id        uuid,
  p_full_name text,
  p_mobile    text,
  p_role      public.app_role
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old  public.profiles;
  v_name text := public._clean_name(p_full_name);
begin
  perform public._assert_admin();

  select * into v_old from public.profiles where id = p_id for update;
  if not found then
    raise exception 'Employee not found' using errcode = 'no_data_found';
  end if;
  if v_name is null then
    raise exception 'Full name is required' using errcode = 'check_violation';
  end if;

  if p_role <> v_old.role then
    if p_id = (select auth.uid()) then
      raise exception 'You cannot change your own role' using errcode = '42501';
    end if;
    if v_old.role = 'admin' and v_old.is_active and public._active_admin_count() <= 1 then
      raise exception 'At least one active Admin is required' using errcode = 'check_violation';
    end if;
    if v_old.role = 'sales_manager' then
      perform public._assert_manager_unassigned(p_id);
    end if;
    if v_old.role = 'telecaller' then
      -- Leaving the telecaller role closes their team and reporting line
      perform public._set_team_membership(p_id, null);
      perform public._end_manager_assignment(p_id);
    end if;
  end if;

  update public.profiles
     set full_name = v_name, mobile = btrim(p_mobile), role = p_role
   where id = p_id;

  perform public._audit('employee.updated', 'profile', p_id, jsonb_build_object(
    'before', jsonb_build_object('full_name', v_old.full_name, 'mobile', v_old.mobile, 'role', v_old.role),
    'after',  jsonb_build_object('full_name', v_name, 'mobile', btrim(p_mobile), 'role', p_role)
  ));
end;
$$;

create or replace function public.admin_set_employee_active(p_id uuid, p_active boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old public.profiles;
begin
  perform public._assert_admin();

  select * into v_old from public.profiles where id = p_id for update;
  if not found then
    raise exception 'Employee not found' using errcode = 'no_data_found';
  end if;
  if v_old.is_active = p_active then
    return;
  end if;

  if not p_active then
    if p_id = (select auth.uid()) then
      raise exception 'You cannot deactivate your own account' using errcode = '42501';
    end if;
    if v_old.role = 'admin' and public._active_admin_count() <= 1 then
      raise exception 'At least one active Admin is required' using errcode = 'check_violation';
    end if;
    if v_old.role = 'sales_manager' then
      perform public._assert_manager_unassigned(p_id);
    end if;
  end if;

  update public.profiles set is_active = p_active where id = p_id;

  perform public._audit(
    case when p_active then 'employee.activated' else 'employee.deactivated' end,
    'profile', p_id, jsonb_build_object('full_name', v_old.full_name, 'role', v_old.role)
  );
end;
$$;

-- Set or clear a telecaller's reporting manager
create or replace function public.admin_set_reporting_manager(p_telecaller_id uuid, p_manager_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old uuid;
begin
  perform public._assert_admin();

  if not exists (select 1 from public.profiles where id = p_telecaller_id and role = 'telecaller') then
    raise exception 'Reporting managers can only be set for Telecallers' using errcode = 'check_violation';
  end if;

  select manager_id into v_old from public.manager_assignments
   where telecaller_id = p_telecaller_id and ended_at is null;

  if public._set_manager_assignment(p_telecaller_id, p_manager_id) then
    perform public._audit('employee.manager_changed', 'profile', p_telecaller_id,
      jsonb_build_object('from_manager_id', v_old, 'to_manager_id', p_manager_id));
  end if;
end;
$$;

-- Records a successful login for the calling user (any role)
create or replace function public.record_login()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.profiles set last_login_at = now()
   where id = (select auth.uid()) and is_active;
$$;

-- Logs a password reset performed by an Admin through the server
create or replace function public.admin_log_password_reset(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public._assert_admin();
  if not exists (select 1 from public.profiles where id = p_id) then
    raise exception 'Employee not found' using errcode = 'no_data_found';
  end if;
  perform public._audit('employee.password_reset', 'profile', p_id, '{}'::jsonb);
end;
$$;

-- ---------------------------------------------------------------------------
-- Teams
-- ---------------------------------------------------------------------------
create or replace function public.admin_create_team(
  p_name text, p_description text, p_manager_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id   uuid;
  v_name text := public._clean_name(p_name);
begin
  perform public._assert_admin();
  if v_name is null then
    raise exception 'Team name is required' using errcode = 'check_violation';
  end if;

  insert into public.teams (name, description, manager_id, created_by)
  values (v_name, nullif(btrim(coalesce(p_description, '')), ''), p_manager_id, (select auth.uid()))
  returning id into v_id;

  perform public._audit('team.created', 'team', v_id, jsonb_build_object(
    'name', v_name, 'manager_id', p_manager_id));
  return v_id;
end;
$$;

-- Updates a team. When the manager changes, every current member is moved to
-- report to the new manager, so the hierarchy stays consistent.
create or replace function public.admin_update_team(
  p_id uuid, p_name text, p_description text, p_manager_id uuid, p_is_active boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old   public.teams;
  v_name  text := public._clean_name(p_name);
  v_member uuid;
  v_moved int := 0;
begin
  perform public._assert_admin();

  select * into v_old from public.teams where id = p_id for update;
  if not found then
    raise exception 'Team not found' using errcode = 'no_data_found';
  end if;
  if v_name is null then
    raise exception 'Team name is required' using errcode = 'check_violation';
  end if;
  if not p_is_active and exists (
    select 1 from public.team_memberships where team_id = p_id and ended_at is null
  ) then
    raise exception 'Move all members out of this team before deactivating it'
      using errcode = 'check_violation';
  end if;

  update public.teams
     set name = v_name,
         description = nullif(btrim(coalesce(p_description, '')), ''),
         manager_id = p_manager_id,
         is_active = p_is_active
   where id = p_id;

  if v_old.manager_id is distinct from p_manager_id then
    for v_member in
      select profile_id from public.team_memberships where team_id = p_id and ended_at is null
    loop
      if public._set_manager_assignment(v_member, p_manager_id) then
        v_moved := v_moved + 1;
      end if;
    end loop;
  end if;

  perform public._audit('team.updated', 'team', p_id, jsonb_build_object(
    'before', jsonb_build_object('name', v_old.name, 'description', v_old.description,
                                 'manager_id', v_old.manager_id, 'is_active', v_old.is_active),
    'after',  jsonb_build_object('name', v_name, 'description', p_description,
                                 'manager_id', p_manager_id, 'is_active', p_is_active),
    'members_reassigned', v_moved
  ));
end;
$$;

-- Adds telecallers to a team, transferring them from any previous team.
-- Each one then reports to the team's manager (if the team has one).
create or replace function public.admin_assign_to_team(p_team_id uuid, p_profile_ids uuid[])
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team    public.teams;
  v_profile uuid;
  v_prev    uuid;
  v_count   int := 0;
begin
  perform public._assert_admin();

  select * into v_team from public.teams where id = p_team_id;
  if not found then
    raise exception 'Team not found' using errcode = 'no_data_found';
  end if;
  if p_profile_ids is null or cardinality(p_profile_ids) = 0 then
    raise exception 'Select at least one Telecaller' using errcode = 'check_violation';
  end if;

  foreach v_profile in array p_profile_ids loop
    if not exists (select 1 from public.profiles where id = v_profile and role = 'telecaller') then
      raise exception 'Only Telecallers can be added to a team' using errcode = 'check_violation';
    end if;

    v_prev := public._set_team_membership(v_profile, p_team_id);
    if v_prev is distinct from p_team_id then
      if v_team.manager_id is not null then
        perform public._set_manager_assignment(v_profile, v_team.manager_id);
      end if;
      perform public._audit(
        case when v_prev is null then 'team.member_added' else 'team.member_transferred' end,
        'profile', v_profile,
        jsonb_build_object('from_team_id', v_prev, 'to_team_id', p_team_id,
                           'manager_id', v_team.manager_id));
      v_count := v_count + 1;
    end if;
  end loop;

  return v_count;
end;
$$;

-- Removes a telecaller from their current team. Their reporting manager is
-- kept, because the reporting line is managed separately.
create or replace function public.admin_remove_from_team(p_profile_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prev uuid;
begin
  perform public._assert_admin();
  v_prev := public._set_team_membership(p_profile_id, null);
  if v_prev is not null then
    perform public._audit('team.member_removed', 'profile', p_profile_id,
      jsonb_build_object('from_team_id', v_prev));
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Self-service reads that expose only what a role may see
-- ---------------------------------------------------------------------------

-- A telecaller's reporting manager: name and mobile only, never the full row
create or replace function public.get_my_manager()
returns table (id uuid, full_name text, mobile text, since timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.full_name, m.mobile, ma.started_at
  from public.manager_assignments ma
  join public.profiles m on m.id = ma.manager_id
  where ma.telecaller_id = (select auth.uid())
    and ma.ended_at is null
    and public.current_app_role() is not null
$$;

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------
revoke execute on function public._assert_admin() from public, anon, authenticated;
revoke execute on function public._audit(text, text, uuid, jsonb) from public, anon, authenticated;
revoke execute on function public._clean_name(text) from public, anon, authenticated;
revoke execute on function public._end_manager_assignment(uuid) from public, anon, authenticated;
revoke execute on function public._set_manager_assignment(uuid, uuid) from public, anon, authenticated;
revoke execute on function public._set_team_membership(uuid, uuid) from public, anon, authenticated;
revoke execute on function public._active_admin_count() from public, anon, authenticated;
revoke execute on function public._assert_manager_unassigned(uuid) from public, anon, authenticated;

revoke execute on function public.admin_register_employee(uuid, text, text, public.app_role, uuid, uuid) from public, anon;
revoke execute on function public.admin_update_employee(uuid, text, text, public.app_role) from public, anon;
revoke execute on function public.admin_set_employee_active(uuid, boolean) from public, anon;
revoke execute on function public.admin_set_reporting_manager(uuid, uuid) from public, anon;
revoke execute on function public.admin_log_password_reset(uuid) from public, anon;
revoke execute on function public.admin_create_team(text, text, uuid) from public, anon;
revoke execute on function public.admin_update_team(uuid, text, text, uuid, boolean) from public, anon;
revoke execute on function public.admin_assign_to_team(uuid, uuid[]) from public, anon;
revoke execute on function public.admin_remove_from_team(uuid) from public, anon;
revoke execute on function public.record_login() from public, anon;
revoke execute on function public.get_my_manager() from public, anon;

grant execute on function public.admin_register_employee(uuid, text, text, public.app_role, uuid, uuid) to authenticated;
grant execute on function public.admin_update_employee(uuid, text, text, public.app_role) to authenticated;
grant execute on function public.admin_set_employee_active(uuid, boolean) to authenticated;
grant execute on function public.admin_set_reporting_manager(uuid, uuid) to authenticated;
grant execute on function public.admin_log_password_reset(uuid) to authenticated;
grant execute on function public.admin_create_team(text, text, uuid) to authenticated;
grant execute on function public.admin_update_team(uuid, text, text, uuid, boolean) to authenticated;
grant execute on function public.admin_assign_to_team(uuid, uuid[]) to authenticated;
grant execute on function public.admin_remove_from_team(uuid) to authenticated;
grant execute on function public.record_login() to authenticated;
grant execute on function public.get_my_manager() to authenticated;
