# Pay&Serve LDP CRM

Centralised web CRM for managing Pay&Serve LDP partner acquisition.
**Phase 1** covers the foundation: secure sign-in, employees, teams and the reporting hierarchy for three roles.

| Role | Can do |
| --- | --- |
| **Admin** | Add/edit employees, set roles, activate/deactivate, reset passwords, create teams, assign Sales Managers and Telecallers, change reporting managers, transfer between teams, see the hierarchy and activity log |
| **Sales Manager** | See their profile, the teams they lead and the Telecallers who report to them. Nothing else. |
| **Telecaller** | See their profile, reporting manager and team. Nothing else. |

Stack: Next.js 16 (App Router, server actions) · TypeScript · Tailwind CSS v4 · PostgreSQL (Render).

## How security works

- **No public sign-up.** Only an Admin creates accounts. The very first Admin comes from `BOOTSTRAP_ADMIN_*` environment variables (used only while no Admin exists) or from `scripts/create-admin.mjs`.
- **Passwords are never stored.** Only a salted scrypt hash is saved, and the database rejects anything that is not one. Sign-in fails with the same message for an unknown number or a wrong password, and 5 wrong attempts lock the account for 15 minutes.
- **Sessions** are random 256-bit tokens in an HttpOnly cookie. The database keeps only their SHA-256, and they expire after 7 days. Deactivating an employee or resetting their password ends all their sessions at once.
- **Permissions are enforced on the server and in the database, not by hiding buttons.**
  - Every page and server action loads the user from the database and checks their role and active status (`requireRole`).
  - Every read goes through role-scoped queries in `src/lib/data/` (`scope.ts` decides which employees and teams a user may see).
  - Every write goes through `src/lib/services/admin.ts`, which re-checks that the actor is an active Admin, runs in one transaction and writes an audit-log entry.
  - The database repeats the key rules with constraints and triggers (`db/schema.sql`): only Sales Managers can lead teams or have reports, only Telecallers can be team members, a manager with a team cannot be demoted, at least one active Admin always remains, and the audit log and history tables refuse deletes.
- **No role escalation.** Only Admins can change roles; an Admin cannot change their own role.
- **History is kept.** Team memberships and reporting-manager assignments are closed (`ended_at`), never deleted. Partial unique indexes allow only one current team and one current manager per person.

## Database

PostgreSQL schema `ldp_crm` (its own schema, so it never touches other tables in the database): `profiles`, `teams`, `team_memberships`, `manager_assignments`, `audit_logs`, `sessions`. UUID keys, foreign keys, check constraints, indexes and timestamps. `db/schema.sql` is idempotent and runs automatically when the app first connects.

## Local development

```bash
docker run -d --name ldp-pg -e POSTGRES_PASSWORD=devpass -e POSTGRES_DB=payandserve_db -p 5433:5432 postgres:16
cp .env.example .env.local
npm install
ADMIN_PASSWORD=Admin12345 npm run create-admin -- "Your Name" <10-digit-mobile>
# (the browser test expects: ADMIN_PASSWORD=Admin12345 npm run create-admin -- "Priya Admin" 9000000001)
npm run dev
```

### Tests

`npm run test:e2e` drives the app in a real browser (Playwright) against an empty `ldp_crm` schema and an Admin created as above. It covers all Phase 1 criteria plus server-side and database-level security checks. Also run `npm run lint`, `npm run typecheck` and `npm run build`.

## Deploying on Render (database on Neon)

The app runs on Render; the database is a free Neon Postgres (it does not expire, unlike Render's free Postgres).

1. Create a Neon project in the Singapore region and copy its connection string. Either the pooled or the direct string works: the app switches to the direct address itself.
2. In Render, set `DATABASE_URL` on the `payandserve-ldp-crm` service to that string. Tables are created on first connection.
3. For the first Admin, set `BOOTSTRAP_ADMIN_NAME`, `BOOTSTRAP_ADMIN_MOBILE` and `BOOTSTRAP_ADMIN_PASSWORD` on the service, sign in, change the password, then delete those three variables.

Any Postgres 14+ works the same way: only `DATABASE_URL` changes.

## Project layout

```
db/schema.sql                 tables, constraints, triggers (idempotent)
src/
  proxy.ts                    signed-out redirect (cookie check only)
  app/(auth)/                 login, forgot password
  app/admin/                  Admin modules
  app/manager/, telecaller/   role dashboards
  app/account/                profile + change password (all roles)
  app/actions/                server actions (auth, employees, teams)
  lib/auth/                   password hashing, sessions, mobile numbers
  lib/db/                     Postgres pool, row types, first-Admin bootstrap
  lib/data/                   role-scoped reads
  lib/services/admin.ts       every Admin write: checked, transactional, audited
  components/                 UI kit, app shell, employee list
scripts/create-admin.mjs      create an Admin from the command line
tests/e2e/phase1.mjs          browser end-to-end + security checks
```

## Phase 2 (not started)

Meeting session settings, LDP model settings and system settings appear in the Admin menu marked *Phase 2*, with no data behind them yet.
