-- =============================================================================
-- Pay&Serve LDP CRM — Phase 1 core schema
-- Tables: profiles, teams, team_memberships, manager_assignments, audit_logs
-- Passwords are never stored here: authentication lives in Supabase Auth
-- (auth.users). profiles.id is a 1:1 foreign key to auth.users.id.
-- =============================================================================

create extension if not exists citext with schema extensions;

-- ---------------------------------------------------------------------------
-- Enum: application roles
-- ---------------------------------------------------------------------------
create type public.app_role as enum ('admin', 'sales_manager', 'telecaller');

-- ---------------------------------------------------------------------------
-- Shared trigger: keep updated_at current
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- profiles: one row per employee, linked to auth.users
-- ---------------------------------------------------------------------------
create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  full_name     text not null,
  mobile        text not null,
  role          public.app_role not null,
  is_active     boolean not null default true,
  last_login_at timestamptz,
  created_by    uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),

  constraint profiles_full_name_len check (char_length(btrim(full_name)) between 2 and 120),
  -- Indian mobile number: 10 digits starting 6-9, stored without country code
  constraint profiles_mobile_format check (mobile ~ '^[6-9][0-9]{9}$'),
  constraint profiles_mobile_unique unique (mobile)
);

create index profiles_role_idx on public.profiles (role);
create index profiles_active_idx on public.profiles (is_active);
create index profiles_full_name_idx on public.profiles (lower(full_name));

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

comment on table public.profiles is 'Employee profile. Identity and password are held by Supabase Auth.';

-- ---------------------------------------------------------------------------
-- teams: a sales team led by one Sales Manager
-- ---------------------------------------------------------------------------
create table public.teams (
  id          uuid primary key default gen_random_uuid(),
  name        extensions.citext not null,
  description text,
  manager_id  uuid references public.profiles (id) on delete restrict,
  is_active   boolean not null default true,
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  constraint teams_name_len check (char_length(btrim(name::text)) between 2 and 80),
  constraint teams_description_len check (description is null or char_length(description) <= 500),
  constraint teams_name_unique unique (name)
);

create index teams_manager_idx on public.teams (manager_id);

create trigger teams_set_updated_at
  before update on public.teams
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- team_memberships: history of which team a Telecaller belongs to.
-- An open row (ended_at is null) is the current membership.
-- Rows are never deleted: transfers close the old row and open a new one.
-- ---------------------------------------------------------------------------
create table public.team_memberships (
  id          uuid primary key default gen_random_uuid(),
  team_id     uuid not null references public.teams (id) on delete restrict,
  profile_id  uuid not null references public.profiles (id) on delete cascade,
  started_at  timestamptz not null default now(),
  ended_at    timestamptz,
  assigned_by uuid references public.profiles (id) on delete set null,
  ended_by    uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),

  constraint team_memberships_period check (ended_at is null or ended_at >= started_at)
);

-- A person can be in at most one team at a time
create unique index team_memberships_one_active_idx
  on public.team_memberships (profile_id) where ended_at is null;
create index team_memberships_team_active_idx
  on public.team_memberships (team_id) where ended_at is null;
create index team_memberships_profile_idx on public.team_memberships (profile_id, started_at desc);

-- ---------------------------------------------------------------------------
-- manager_assignments: history of a Telecaller's reporting manager.
-- An open row (ended_at is null) is the current reporting line.
-- ---------------------------------------------------------------------------
create table public.manager_assignments (
  id            uuid primary key default gen_random_uuid(),
  telecaller_id uuid not null references public.profiles (id) on delete cascade,
  manager_id    uuid not null references public.profiles (id) on delete restrict,
  started_at    timestamptz not null default now(),
  ended_at      timestamptz,
  assigned_by   uuid references public.profiles (id) on delete set null,
  ended_by      uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),

  constraint manager_assignments_period check (ended_at is null or ended_at >= started_at),
  constraint manager_assignments_not_self check (telecaller_id <> manager_id)
);

create unique index manager_assignments_one_active_idx
  on public.manager_assignments (telecaller_id) where ended_at is null;
create index manager_assignments_manager_active_idx
  on public.manager_assignments (manager_id) where ended_at is null;
create index manager_assignments_telecaller_idx
  on public.manager_assignments (telecaller_id, started_at desc);

-- ---------------------------------------------------------------------------
-- audit_logs: append-only record of administrative activity
-- ---------------------------------------------------------------------------
create table public.audit_logs (
  id          uuid primary key default gen_random_uuid(),
  actor_id    uuid references public.profiles (id) on delete set null,
  action      text not null,
  entity_type text not null,
  entity_id   uuid,
  details     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),

  constraint audit_logs_action_len check (char_length(action) between 3 and 80)
);

create index audit_logs_created_idx on public.audit_logs (created_at desc);
create index audit_logs_entity_idx on public.audit_logs (entity_type, entity_id);
create index audit_logs_actor_idx on public.audit_logs (actor_id);

-- Audit rows can never be changed or removed, even by table owners via API
create or replace function public.prevent_audit_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'audit_logs is append-only';
end;
$$;

create trigger audit_logs_immutable
  before update or delete on public.audit_logs
  for each row execute function public.prevent_audit_mutation();

-- ---------------------------------------------------------------------------
-- Integrity triggers: role rules that constraints alone cannot express
-- ---------------------------------------------------------------------------

-- teams.manager_id must reference an active sales manager
create or replace function public.check_team_manager()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.manager_id is not distinct from old.manager_id then
    return new;
  end if;
  if new.manager_id is not null and not exists (
    select 1 from public.profiles p
    where p.id = new.manager_id and p.role = 'sales_manager' and p.is_active
  ) then
    raise exception 'Team manager must be an active Sales Manager'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger teams_check_manager
  before insert or update of manager_id on public.teams
  for each row execute function public.check_team_manager();

-- team memberships are for telecallers only, and only into active teams
create or replace function public.check_team_membership()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.ended_at is null then
    if not exists (
      select 1 from public.profiles p
      where p.id = new.profile_id and p.role = 'telecaller'
    ) then
      raise exception 'Only Telecallers can be added to a team as members'
        using errcode = 'check_violation';
    end if;
    if not exists (select 1 from public.teams t where t.id = new.team_id and t.is_active) then
      raise exception 'Cannot add members to an inactive team'
        using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;

create trigger team_memberships_check
  before insert or update on public.team_memberships
  for each row execute function public.check_team_membership();

-- manager assignments link a telecaller to an active sales manager
create or replace function public.check_manager_assignment()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.ended_at is null then
    if not exists (
      select 1 from public.profiles p where p.id = new.telecaller_id and p.role = 'telecaller'
    ) then
      raise exception 'Only Telecallers can be assigned a reporting manager'
        using errcode = 'check_violation';
    end if;
    if not exists (
      select 1 from public.profiles p
      where p.id = new.manager_id and p.role = 'sales_manager' and p.is_active
    ) then
      raise exception 'Reporting manager must be an active Sales Manager'
        using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;

create trigger manager_assignments_check
  before insert or update on public.manager_assignments
  for each row execute function public.check_manager_assignment();
