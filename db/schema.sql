-- Pay&Serve LDP CRM, Phase 1 schema (PostgreSQL 14+).
-- Idempotent: the app runs it on first connection; scripts/create-admin.mjs runs it too.
-- Everything lives in its own schema so it never touches other tables in the database.

create schema if not exists ldp_crm;

create table if not exists ldp_crm.profiles (
  id            uuid primary key default gen_random_uuid(),
  full_name     text not null check (char_length(full_name) between 2 and 80),
  mobile        text not null check (mobile ~ '^[6-9][0-9]{9}$'),
  role          text not null check (role in ('admin', 'sales_manager', 'telecaller')),
  is_active     boolean not null default true,
  -- Only a scrypt hash is accepted: a plain password can never be stored.
  password_hash text not null check (password_hash ~ '^scrypt\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$'),
  failed_logins integer not null default 0 check (failed_logins >= 0),
  locked_until  timestamptz,
  last_login_at timestamptz,
  created_by    uuid references ldp_crm.profiles (id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint profiles_mobile_unique unique (mobile)
);
create index if not exists profiles_role_active on ldp_crm.profiles (role, is_active);

create table if not exists ldp_crm.teams (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 2 and 60),
  description text check (char_length(description) <= 300),
  manager_id  uuid references ldp_crm.profiles (id),
  is_active   boolean not null default true,
  created_by  uuid references ldp_crm.profiles (id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index if not exists teams_name_unique on ldp_crm.teams (lower(name));
create index if not exists teams_manager on ldp_crm.teams (manager_id);

-- History of team membership. ended_at is null for the current one.
create table if not exists ldp_crm.team_memberships (
  id          uuid primary key default gen_random_uuid(),
  team_id     uuid not null references ldp_crm.teams (id),
  profile_id  uuid not null references ldp_crm.profiles (id),
  started_at  timestamptz not null default now(),
  ended_at    timestamptz,
  assigned_by uuid references ldp_crm.profiles (id),
  ended_by    uuid references ldp_crm.profiles (id),
  check (ended_at is null or ended_at >= started_at)
);
create unique index if not exists one_active_membership on ldp_crm.team_memberships (profile_id) where ended_at is null;
create index if not exists memberships_team_current on ldp_crm.team_memberships (team_id) where ended_at is null;
create index if not exists memberships_profile_history on ldp_crm.team_memberships (profile_id, started_at desc);

-- History of reporting lines. ended_at is null for the current one.
create table if not exists ldp_crm.manager_assignments (
  id            uuid primary key default gen_random_uuid(),
  telecaller_id uuid not null references ldp_crm.profiles (id),
  manager_id    uuid not null references ldp_crm.profiles (id),
  started_at    timestamptz not null default now(),
  ended_at      timestamptz,
  assigned_by   uuid references ldp_crm.profiles (id),
  ended_by      uuid references ldp_crm.profiles (id),
  check (telecaller_id <> manager_id),
  check (ended_at is null or ended_at >= started_at)
);
create unique index if not exists one_active_manager on ldp_crm.manager_assignments (telecaller_id) where ended_at is null;
create index if not exists assignments_manager_current on ldp_crm.manager_assignments (manager_id) where ended_at is null;
create index if not exists assignments_telecaller_history on ldp_crm.manager_assignments (telecaller_id, started_at desc);

create table if not exists ldp_crm.audit_logs (
  id          uuid primary key default gen_random_uuid(),
  actor_id    uuid references ldp_crm.profiles (id),
  action      text not null,
  entity_type text not null,
  entity_id   uuid,
  details     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists audit_created on ldp_crm.audit_logs (created_at desc);
create index if not exists audit_entity on ldp_crm.audit_logs (entity_id, created_at desc);

-- Only the sha256 of each session token is stored.
create table if not exists ldp_crm.sessions (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'),
  profile_id uuid not null references ldp_crm.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists sessions_profile on ldp_crm.sessions (profile_id);
create index if not exists sessions_expires on ldp_crm.sessions (expires_at);

-- ---------------------------------------------------------------------------
-- Business rules enforced by the database itself, whatever the app does.
-- ---------------------------------------------------------------------------

create or replace function ldp_crm.enforce_roles() returns trigger
language plpgsql set search_path = ldp_crm as $$
begin
  if tg_table_name = 'teams' then
    if new.manager_id is not null and not exists
       (select 1 from profiles where id = new.manager_id and role = 'sales_manager') then
      raise exception 'A team manager must be a Sales Manager' using errcode = 'check_violation';
    end if;
  elsif tg_table_name = 'team_memberships' then
    if new.ended_at is null and not exists
       (select 1 from profiles where id = new.profile_id and role = 'telecaller') then
      raise exception 'Only Telecallers can be team members' using errcode = 'check_violation';
    end if;
  elsif tg_table_name = 'manager_assignments' then
    if new.ended_at is null and not exists
       (select 1 from profiles where id = new.telecaller_id and role = 'telecaller') then
      raise exception 'Only Telecallers have a reporting manager' using errcode = 'check_violation';
    end if;
    if new.ended_at is null and not exists
       (select 1 from profiles where id = new.manager_id and role = 'sales_manager') then
      raise exception 'A reporting manager must be a Sales Manager' using errcode = 'check_violation';
    end if;
  elsif tg_table_name = 'profiles' and new.role is distinct from old.role then
    if old.role = 'sales_manager' and (
         exists (select 1 from teams where manager_id = old.id)
      or exists (select 1 from manager_assignments where manager_id = old.id and ended_at is null)) then
      raise exception 'This Sales Manager still leads a team or has Telecallers' using errcode = 'check_violation';
    end if;
    if old.role = 'telecaller' and (
         exists (select 1 from team_memberships where profile_id = old.id and ended_at is null)
      or exists (select 1 from manager_assignments where telecaller_id = old.id and ended_at is null)) then
      raise exception 'Remove the Telecaller from their team and manager first' using errcode = 'check_violation';
    end if;
  end if;
  return new;
end $$;

create or replace trigger teams_roles before insert or update on ldp_crm.teams
  for each row execute function ldp_crm.enforce_roles();
create or replace trigger memberships_roles before insert or update on ldp_crm.team_memberships
  for each row execute function ldp_crm.enforce_roles();
create or replace trigger assignments_roles before insert or update on ldp_crm.manager_assignments
  for each row execute function ldp_crm.enforce_roles();
create or replace trigger profiles_roles before update of role on ldp_crm.profiles
  for each row execute function ldp_crm.enforce_roles();

-- At least one active Admin must always remain.
create or replace function ldp_crm.keep_an_admin() returns trigger
language plpgsql set search_path = ldp_crm as $$
begin
  if old.role = 'admin' and old.is_active and (new.role <> 'admin' or not new.is_active)
     and not exists (select 1 from profiles where role = 'admin' and is_active and id <> old.id) then
    raise exception 'At least one active Admin is required' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create or replace trigger profiles_keep_admin before update of role, is_active on ldp_crm.profiles
  for each row execute function ldp_crm.keep_an_admin();

-- The audit log is append-only.
create or replace function ldp_crm.audit_append_only() returns trigger
language plpgsql as $$
begin
  raise exception '% is append-only', tg_table_name using errcode = 'insufficient_privilege';
end $$;
create or replace trigger audit_no_update before update or delete on ldp_crm.audit_logs
  for each row execute function ldp_crm.audit_append_only();
-- History rows are closed, never deleted.
create or replace trigger memberships_no_delete before delete on ldp_crm.team_memberships
  for each row execute function ldp_crm.audit_append_only();
create or replace trigger assignments_no_delete before delete on ldp_crm.manager_assignments
  for each row execute function ldp_crm.audit_append_only();

-- ---------------------------------------------------------------------------
-- Customers (leads) and their follow-up history
-- ---------------------------------------------------------------------------

create table if not exists ldp_crm.customers (
  id             uuid primary key default gen_random_uuid(),
  full_name      text not null check (char_length(full_name) between 2 and 120),
  mobile         text not null check (mobile ~ '^[6-9][0-9]{9}$'),
  district       text check (char_length(district) <= 80),
  address        text check (char_length(address) <= 500),
  status         text not null default 'new'
                 check (status in ('new', 'in_conversation', 'follow_up', 'hot_deal', 'converted', 'not_interested')),
  rating         smallint check (rating between 1 and 5),
  next_follow_up date,
  owner_id       uuid not null references ldp_crm.profiles (id),
  created_by     uuid not null references ldp_crm.profiles (id),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint customers_mobile_unique unique (mobile)
);
create index if not exists customers_owner on ldp_crm.customers (owner_id, updated_at desc);
create index if not exists customers_status on ldp_crm.customers (status);
create index if not exists customers_follow_up on ldp_crm.customers (next_follow_up) where next_follow_up is not null;

-- Every call or status change is a new row; rows are never edited or deleted.
create table if not exists ldp_crm.customer_updates (
  id             uuid primary key default gen_random_uuid(),
  customer_id    uuid not null references ldp_crm.customers (id),
  author_id      uuid not null references ldp_crm.profiles (id),
  status         text not null
                 check (status in ('new', 'in_conversation', 'follow_up', 'hot_deal', 'converted', 'not_interested')),
  rating         smallint check (rating between 1 and 5),
  next_follow_up date,
  note           text check (char_length(note) <= 1000),
  created_at     timestamptz not null default now()
);
create index if not exists customer_updates_customer on ldp_crm.customer_updates (customer_id, created_at desc);

create or replace trigger customer_updates_append_only before update or delete on ldp_crm.customer_updates
  for each row execute function ldp_crm.audit_append_only();

-- A customer always belongs to an active employee.
create or replace function ldp_crm.customer_owner_active() returns trigger
language plpgsql set search_path = ldp_crm as $$
begin
  if (tg_op = 'INSERT' or new.owner_id is distinct from old.owner_id)
     and not exists (select 1 from profiles where id = new.owner_id and is_active) then
    raise exception 'A customer must be assigned to an active employee' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create or replace trigger customers_owner_active before insert or update of owner_id on ldp_crm.customers
  for each row execute function ldp_crm.customer_owner_active();
