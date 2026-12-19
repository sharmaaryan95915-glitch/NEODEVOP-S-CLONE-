-- Database security tests for Phase 1. Run with: npx supabase test db
-- Each block switches to the "authenticated" API role with a given user's JWT
-- claims, exactly as PostgREST does for real requests.
begin;
create extension if not exists pgtap with schema extensions;
select plan(53);

-- ---------------------------------------------------------------------------
-- Fixtures: auth users (ids are fixed so tests can refer to them)
-- ---------------------------------------------------------------------------
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a1@test.local', '', now(), now()),
  ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a2@test.local', '', now(), now()),
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'm1@test.local', '', now(), now()),
  ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'm2@test.local', '', now(), now()),
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 't1@test.local', '', now(), now()),
  ('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 't2@test.local', '', now(), now()),
  ('00000000-0000-0000-0000-0000000000c3', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 't3@test.local', '', now(), now()),
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'x1@test.local', '', now(), now());

-- Bootstrap admin, inserted as the database owner (as scripts/create-admin does with the service role)
insert into public.profiles (id, full_name, mobile, role)
values ('00000000-0000-0000-0000-0000000000a1', 'Asha Admin', '9000000001', 'admin');
-- Tests use 90000000xx mobiles so they do not clash with data already in a dev database

create or replace function pg_temp.login(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

create or replace function pg_temp.logout() returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
end $$;

-- ---------------------------------------------------------------------------
-- Anonymous visitors see nothing
-- ---------------------------------------------------------------------------
set local role anon;
select throws_ok($$ select * from public.profiles $$, '42501', null, 'anon cannot read profiles');
select throws_ok($$ select public.admin_create_team('X', null, null) $$, '42501', null, 'anon cannot call admin functions');
reset role;

-- ---------------------------------------------------------------------------
-- Admin builds the organisation
-- ---------------------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');

select lives_ok($$ select public.admin_register_employee('00000000-0000-0000-0000-0000000000b1', 'Meera Manager', '9000000011', 'sales_manager') $$, 'admin creates manager 1');
select lives_ok($$ select public.admin_register_employee('00000000-0000-0000-0000-0000000000b2', 'Mohan Manager', '9000000012', 'sales_manager') $$, 'admin creates manager 2');
select lives_ok($$ select public.admin_register_employee('00000000-0000-0000-0000-0000000000a2', 'Arjun Admin', '9000000002', 'admin') $$, 'admin creates second admin');

select throws_ok($$ select public.admin_register_employee('00000000-0000-0000-0000-0000000000d1', 'Bad Mobile', '12345', 'telecaller') $$, '23514', null, 'invalid mobile rejected');
select throws_ok($$ select public.admin_register_employee('00000000-0000-0000-0000-0000000000d1', 'Dup Mobile', '9000000011', 'telecaller') $$, '23505', null, 'duplicate mobile rejected');
select throws_ok($$ select public.admin_register_employee('00000000-0000-0000-0000-0000000000d1', 'Mgr With Team', '9000000099', 'sales_manager', '00000000-0000-0000-0000-0000000000b1') $$, '23514', null, 'non-telecaller cannot get a reporting manager');

select lives_ok($$ select public.admin_create_team('North Zone', 'Delhi NCR partners', '00000000-0000-0000-0000-0000000000b1') $$, 'admin creates team North');
select lives_ok($$ select public.admin_create_team('South Zone', null, '00000000-0000-0000-0000-0000000000b2') $$, 'admin creates team South');
select throws_ok($$ select public.admin_create_team('north zone', null, null) $$, '23505', null, 'team names are unique, case-insensitive');
select throws_ok($$ select public.admin_create_team('Bad Mgr Team', null, '00000000-0000-0000-0000-0000000000a2') $$, '23514', null, 'team manager must be a Sales Manager');

-- Telecallers: t1 created straight into North; t2 & t3 created and then assigned
select lives_ok($$ select public.admin_register_employee('00000000-0000-0000-0000-0000000000c1', 'Tara Telecaller', '9000000021', 'telecaller', null, (select id from public.teams where name = 'North Zone')) $$, 'telecaller created into a team');
select lives_ok($$ select public.admin_register_employee('00000000-0000-0000-0000-0000000000c2', 'Tarun Telecaller', '9000000022', 'telecaller') $$, 'telecaller 2 created');
select lives_ok($$ select public.admin_register_employee('00000000-0000-0000-0000-0000000000c3', 'Tina Telecaller', '9000000023', 'telecaller') $$, 'telecaller 3 created');

select is((select public.admin_assign_to_team((select id from public.teams where name = 'North Zone'), array['00000000-0000-0000-0000-0000000000c2']::uuid[])), 1, 't2 added to North');
select is((select public.admin_assign_to_team((select id from public.teams where name = 'South Zone'), array['00000000-0000-0000-0000-0000000000c3']::uuid[])), 1, 't3 added to South');
select throws_ok($$ select public.admin_assign_to_team((select id from public.teams where name = 'South Zone'), array['00000000-0000-0000-0000-0000000000b1']::uuid[]) $$, '23514', null, 'managers cannot be added as team members');

-- Reporting hierarchy follows the team manager
select is((select manager_name from public.employee_directory where id = '00000000-0000-0000-0000-0000000000c1'), 'Meera Manager', 't1 reports to Meera via team');
select is((select manager_name from public.employee_directory where id = '00000000-0000-0000-0000-0000000000c2'), 'Meera Manager', 't2 reports to Meera via team');
select is((select manager_name from public.employee_directory where id = '00000000-0000-0000-0000-0000000000c3'), 'Mohan Manager', 't3 reports to Mohan via team');
select pg_temp.logout();
select set_config('test.total_profiles', (select count(*)::text from public.profiles), true);
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
select is((select count(*)::int from public.employee_directory), current_setting('test.total_profiles')::int, 'admin sees every employee');

-- Admin safety rails
select throws_ok($$ select public.admin_update_employee('00000000-0000-0000-0000-0000000000a1', 'Asha Admin', '9000000001', 'telecaller') $$, '42501', null, 'admin cannot change own role');
select throws_ok($$ select public.admin_set_employee_active('00000000-0000-0000-0000-0000000000a1', false) $$, '42501', null, 'admin cannot deactivate self');
select throws_ok($$ select public.admin_set_employee_active('00000000-0000-0000-0000-0000000000b1', false) $$, '23514', null, 'cannot deactivate a manager who still leads a team');

-- ---------------------------------------------------------------------------
-- Sales manager: own team only
-- ---------------------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
select results_eq($$ select id from public.profiles order by mobile $$,
  $$ values ('00000000-0000-0000-0000-0000000000b1'::uuid), ('00000000-0000-0000-0000-0000000000c1'::uuid), ('00000000-0000-0000-0000-0000000000c2'::uuid) $$,
  'manager 1 sees self and own telecallers only');
select results_eq($$ select name from public.team_overview $$, $$ values ('North Zone') $$, 'manager 1 sees only own team');
select is((select count(*)::int from public.audit_logs), 0, 'manager cannot read audit logs');
select throws_ok($$ select public.admin_create_team('Rogue', null, null) $$, '42501', null, 'manager cannot create teams');
select throws_ok($$ select public.admin_update_employee('00000000-0000-0000-0000-0000000000b1', 'Meera', '9000000011', 'admin') $$, '42501', null, 'manager cannot promote self');
select throws_ok($$ update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000b1' $$, '42501', null, 'manager cannot update profiles directly');
select throws_ok($$ insert into public.teams (name) values ('Direct') $$, '42501', null, 'manager cannot insert teams directly');

-- ---------------------------------------------------------------------------
-- Telecaller: self, own team, own manager's name & mobile
-- ---------------------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000c1');
select results_eq($$ select id from public.profiles $$, $$ values ('00000000-0000-0000-0000-0000000000c1'::uuid) $$, 'telecaller sees only own profile');
select results_eq($$ select name from public.team_overview $$, $$ values ('North Zone') $$, 'telecaller sees own team');
select results_eq($$ select full_name from public.get_my_manager() $$, $$ values ('Meera Manager') $$, 'telecaller sees own manager');
select is((select count(*)::int from public.team_memberships), 1, 'telecaller sees only own membership');
select throws_ok($$ select public.admin_assign_to_team((select id from public.teams limit 1), array['00000000-0000-0000-0000-0000000000c1']::uuid[]) $$, '42501', null, 'telecaller cannot call admin functions');
select throws_ok($$ update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000c1' $$, '42501', null, 'telecaller cannot escalate own role');
select throws_ok($$ delete from public.audit_logs $$, '42501', null, 'telecaller cannot delete audit logs');

-- ---------------------------------------------------------------------------
-- Transfers keep history and move the reporting line
-- ---------------------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
select is((select public.admin_assign_to_team((select id from public.teams where name = 'South Zone'), array['00000000-0000-0000-0000-0000000000c2']::uuid[])), 1, 't2 transferred to South');
select is((select count(*)::int from public.team_memberships where profile_id = '00000000-0000-0000-0000-0000000000c2'), 2, 'old membership preserved as history');
select is((select count(*)::int from public.manager_assignments where telecaller_id = '00000000-0000-0000-0000-0000000000c2'), 2, 'old reporting line preserved as history');
select is((select manager_name from public.employee_directory where id = '00000000-0000-0000-0000-0000000000c2'), 'Mohan Manager', 't2 now reports to Mohan');

select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
select results_eq($$ select id from public.profiles where role = 'telecaller' $$, $$ values ('00000000-0000-0000-0000-0000000000c1'::uuid) $$, 'manager 1 no longer sees transferred telecaller');

-- Changing a team's manager moves every member's reporting line
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
select lives_ok($$ select public.admin_update_team((select id from public.teams where name = 'South Zone'), 'South Zone', null, '00000000-0000-0000-0000-0000000000b1', true) $$, 'South handed to Meera');
select is((select count(*)::int from public.employee_directory where manager_name = 'Meera Manager'), 3, 'all South members now report to Meera');

-- ---------------------------------------------------------------------------
-- Deactivation removes access at the database level
-- ---------------------------------------------------------------------------
select lives_ok($$ select public.admin_set_employee_active('00000000-0000-0000-0000-0000000000c1', false) $$, 'admin deactivates t1');
select pg_temp.login('00000000-0000-0000-0000-0000000000c1');
select is((select count(*)::int from public.team_overview), 0, 'deactivated telecaller loses team access');
select is((select count(*)::int from public.get_my_manager()), 0, 'deactivated telecaller loses manager access');

-- ---------------------------------------------------------------------------
-- Audit trail
-- ---------------------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
select ok((select count(*) from public.audit_logs) >= 10, 'admin actions were audited');
select ok(exists (select 1 from public.audit_logs where action = 'team.member_transferred' and entity_id = '00000000-0000-0000-0000-0000000000c2'), 'transfer audited');
select pg_temp.logout();
select throws_ok($$ update public.audit_logs set action = 'tampered' $$, 'P0001', 'audit_logs is append-only', 'audit log is immutable even for the owner');

-- Mohan leads no team now, has no reports: can be deactivated
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
select lives_ok($$ select public.admin_set_employee_active('00000000-0000-0000-0000-0000000000b2', false) $$, 'unassigned manager can be deactivated');

select * from finish();
rollback;
