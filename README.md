# Pay&Serve LDP CRM

Centralised web CRM for managing Pay&Serve LDP partner acquisition.
**Phase 1** covers the foundation: secure sign-in, employees, teams and the reporting hierarchy for three roles.

| Role | Can do |
| --- | --- |
| **Admin** | Add/edit employees, set roles, activate/deactivate, reset passwords, create teams, assign Sales Managers and Telecallers, change reporting managers, transfer between teams, see the hierarchy and activity log |
| **Sales Manager** | See their profile, the teams they lead and the Telecallers who report to them. Nothing else. |
| **Telecaller** | See their profile, reporting manager and team. Nothing else. |

Stack: Next.js 16 (App Router, server actions) · TypeScript · Tailwind CSS v4 · Supabase (Auth + PostgreSQL with Row Level Security).

## How security works

Permissions are enforced in three layers; the UI hiding things is never the only check.

1. **Database (the real boundary).** Every table has Row Level Security. Signed-in users get read-only access, filtered per role. There are no insert/update/delete grants for API users at all: every change goes through a `SECURITY DEFINER` function (`admin_*`) that verifies the caller is an active Admin, validates the change, and writes an `audit_logs` row in the same transaction. Audit logs cannot be edited or deleted. Deactivated users lose all access immediately.
2. **Server.** Every page and server action re-checks the session and role (`requireRole`). Input is validated with zod.
3. **Edge.** `src/proxy.ts` refreshes the session and sends signed-out visitors to `/login`.

Other rules: no public sign-up (disabled in Supabase), passwords live only in Supabase Auth (hashed), an Admin cannot change their own role or deactivate themselves, the last active Admin cannot be removed, and a Sales Manager who still leads a team or has reports cannot be demoted or deactivated.

**Login IDs.** Employees sign in with their 10-digit mobile number. Supabase Auth stores this as an internal address (`m<mobile>@AUTH_EMAIL_DOMAIN`) that never receives mail, so no SMS provider is needed. Don't change `AUTH_EMAIL_DOMAIN` after go-live.

**Forgotten passwords.** An Admin sets a new temporary password from the employee's page; the employee then changes it under *My profile*. (Self-service reset by SMS OTP needs an SMS provider and can be added later.)

## Database

Migrations are in `supabase/migrations/`:

| Table | Purpose |
| --- | --- |
| `profiles` | One row per employee, 1:1 with `auth.users`. Name, mobile (unique), role, active flag. |
| `teams` | Team name (unique, case-insensitive), description, its Sales Manager. |
| `team_memberships` | Which team each Telecaller is in. Transfers close the old row and open a new one, so history is kept. |
| `manager_assignments` | Each Telecaller's reporting manager, with history. Joining a team sets it to the team's manager. |
| `audit_logs` | Append-only log of every administrative action. |

Views `employee_directory` and `team_overview` run with the caller's permissions (`security_invoker`), so RLS still applies.

## Local development

Requires Node 20+ and Docker.

```bash
npm install
npx supabase start          # local Postgres + Auth; prints the keys
cp .env.example .env.local  # paste the URL, publishable key and secret key
npm run create-admin -- "Your Name" 98XXXXXXXX
npm run dev                 # http://localhost:3000
```

### Tests

```bash
npm run db:test             # 53 pgTAP tests: RLS and admin functions for every role
npm run lint && npm run typecheck && npm run build
node --env-file=.env.local tests/e2e/phase1.mjs   # browser test of all Phase 1 criteria (fresh DB + app running)
```

## Deploying

1. **Supabase project.** Create a project, then link and push the migrations:
   ```bash
   npx supabase link --project-ref <ref>
   npx supabase db push
   ```
   In the dashboard, under **Authentication → Sign In / Providers**: turn **off** "Allow new users to sign up", keep Email enabled, turn **off** "Confirm email". Under **Rate Limits**, raise the sign-in limit if many employees sign in from the same office network.
2. **First Admin.** With the production keys in your environment:
   `node --env-file=.env.production scripts/create-admin.mjs "Full Name" 98XXXXXXXX`
3. **Web app on Render.** `render.yaml` defines a Node web service. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` and `AUTH_EMAIL_DOMAIN` in the Render dashboard. Add the Render URL to Supabase **Authentication → URL Configuration → Site URL**.

## Project layout

```
src/
  proxy.ts                    session refresh + signed-out redirect
  app/(auth)/                 login, forgot password
  app/admin/                  Admin modules
  app/manager/, telecaller/   role dashboards
  app/account/                profile + change password (all roles)
  app/actions/                server actions (auth, employees, teams)
  lib/auth/                   session helpers, mobile ↔ login ID
  lib/data/                   reads (all through the user's RLS-scoped client)
  lib/supabase/               clients: user (RLS) and admin (Auth admin only)
  components/                 UI kit, app shell, employee list
supabase/migrations/          schema, RLS, admin functions
supabase/tests/               pgTAP security tests
scripts/create-admin.mjs      bootstrap the first Admin
```

## Phase 2 (not started)

Meeting session settings, LDP model settings and system settings appear in the Admin menu marked *Phase 2*, with no data behind them yet.
