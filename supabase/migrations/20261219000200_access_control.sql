-- =============================================================================
-- Pay&Serve LDP CRM — access control
-- Row Level Security on every table. The API roles (anon, authenticated) get
-- read access only, filtered by RLS. Every write goes through the
-- SECURITY DEFINER functions in the next migration, which check the caller's
-- role inside the database. There are no INSERT/UPDATE/DELETE policies, so a
-- client can never write a table directly, whatever the UI does.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Role helpers. SECURITY DEFINER so they can read profiles without recursing
-- into profiles' own RLS policies. An inactive employee has no role.
-- ---------------------------------------------------------------------------
create or replace function public.current_app_role()
returns public.app_role
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles p
  where p.id = (select auth.uid()) and p.is_active
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_app_role() = 'admin', false)
$$;

-- Is the target profile a telecaller who reports to, or sits in a team led by,
-- the calling (active) sales manager?
create or replace function public.manages_profile(target uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.current_app_role() = 'sales_manager' and (
    exists (
      select 1 from public.manager_assignments ma
      where ma.telecaller_id = target
        and ma.manager_id = (select auth.uid())
        and ma.ended_at is null
    )
    or exists (
      select 1
      from public.team_memberships tm
      join public.teams t on t.id = tm.team_id
      where tm.profile_id = target
        and tm.ended_at is null
        and t.manager_id = (select auth.uid())
    )
  )
$$;

-- Is the calling (active) user a current member of the team?
create or replace function public.is_member_of_team(target_team uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.current_app_role() is not null and exists (
    select 1 from public.team_memberships tm
    where tm.team_id = target_team
      and tm.profile_id = (select auth.uid())
      and tm.ended_at is null
  )
$$;

-- Does the calling (active) sales manager lead the team?
create or replace function public.leads_team(target_team uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.current_app_role() = 'sales_manager' and exists (
    select 1 from public.teams t
    where t.id = target_team and t.manager_id = (select auth.uid())
  )
$$;

-- ---------------------------------------------------------------------------
-- Enable RLS everywhere
-- ---------------------------------------------------------------------------
alter table public.profiles            enable row level security;
alter table public.teams               enable row level security;
alter table public.team_memberships    enable row level security;
alter table public.manager_assignments enable row level security;
alter table public.audit_logs          enable row level security;

alter table public.profiles            force row level security;
alter table public.teams               force row level security;
alter table public.team_memberships    force row level security;
alter table public.manager_assignments force row level security;
alter table public.audit_logs          force row level security;

-- ---------------------------------------------------------------------------
-- Table privileges: read-only for signed-in users, nothing for anon
-- ---------------------------------------------------------------------------
revoke all on public.profiles, public.teams, public.team_memberships,
              public.manager_assignments, public.audit_logs
  from anon, authenticated;

grant select on public.profiles, public.teams, public.team_memberships,
                public.manager_assignments, public.audit_logs
  to authenticated;

-- ---------------------------------------------------------------------------
-- SELECT policies
-- ---------------------------------------------------------------------------

-- profiles: yourself (even if deactivated, so the app can tell you so),
-- everything for admins, and your own telecallers for sales managers.
create policy profiles_select on public.profiles
  for select to authenticated
  using (
    id = (select auth.uid())
    or (select public.is_admin())
    or public.manages_profile(id)
  );

-- teams: admins see all; managers see teams they lead; telecallers see their team
create policy teams_select on public.teams
  for select to authenticated
  using (
    (select public.is_admin())
    or public.leads_team(id)
    or public.is_member_of_team(id)
  );

-- team_memberships: admins; the team's manager; the member's own rows
create policy team_memberships_select on public.team_memberships
  for select to authenticated
  using (
    (select public.is_admin())
    or public.leads_team(team_id)
    or (profile_id = (select auth.uid()) and (select public.current_app_role()) is not null)
  );

-- manager_assignments: admins; the manager; the telecaller
create policy manager_assignments_select on public.manager_assignments
  for select to authenticated
  using (
    (select public.is_admin())
    or (
      (select public.current_app_role()) is not null
      and (manager_id = (select auth.uid()) or telecaller_id = (select auth.uid()))
    )
  );

-- audit_logs: admins only
create policy audit_logs_select on public.audit_logs
  for select to authenticated
  using ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- Read-only views for the app. security_invoker = true makes them run with
-- the caller's rights, so the RLS policies above still apply to every row.
-- ---------------------------------------------------------------------------
create view public.employee_directory
with (security_invoker = true)
as
select
  p.id,
  p.full_name,
  p.mobile,
  p.role,
  p.is_active,
  p.last_login_at,
  p.created_at,
  p.updated_at,
  tm.team_id,
  t.name::text as team_name,
  ma.manager_id,
  m.full_name as manager_name
from public.profiles p
left join public.team_memberships tm
  on tm.profile_id = p.id and tm.ended_at is null
left join public.teams t on t.id = tm.team_id
left join public.manager_assignments ma
  on ma.telecaller_id = p.id and ma.ended_at is null
left join public.profiles m on m.id = ma.manager_id;

create view public.team_overview
with (security_invoker = true)
as
select
  t.id,
  t.name::text as name,
  t.description,
  t.is_active,
  t.manager_id,
  m.full_name as manager_name,
  t.created_at,
  t.updated_at,
  (select count(*) from public.team_memberships tm
     where tm.team_id = t.id and tm.ended_at is null)::int as member_count
from public.teams t
left join public.profiles m on m.id = t.manager_id;

revoke all on public.employee_directory, public.team_overview from anon, authenticated;
grant select on public.employee_directory, public.team_overview to authenticated;

-- ---------------------------------------------------------------------------
-- Function privileges: helpers are callable by signed-in users only
-- ---------------------------------------------------------------------------
revoke execute on function public.current_app_role() from public, anon;
revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.manages_profile(uuid) from public, anon;
revoke execute on function public.is_member_of_team(uuid) from public, anon;
revoke execute on function public.leads_team(uuid) from public, anon;
grant execute on function public.current_app_role() to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.manages_profile(uuid) to authenticated;
grant execute on function public.is_member_of_team(uuid) to authenticated;
grant execute on function public.leads_team(uuid) to authenticated;

-- Trigger functions are never called through the API
revoke execute on function public.set_updated_at() from public, anon, authenticated;
revoke execute on function public.prevent_audit_mutation() from public, anon, authenticated;
revoke execute on function public.check_team_manager() from public, anon, authenticated;
revoke execute on function public.check_team_membership() from public, anon, authenticated;
revoke execute on function public.check_manager_assignment() from public, anon, authenticated;
