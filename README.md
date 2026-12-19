# Pay&Serve LDP CRM

Centralised web CRM for managing Pay&Serve LDP partner acquisition.
**Phase 1** covers the foundation: secure sign-in, employees, teams and the reporting hierarchy for three roles.

| Role | Can do |
| --- | --- |
| **Admin** | Add/edit employees, set roles, activate/deactivate, reset passwords, create teams, assign Sales Managers and Telecallers, change reporting managers, transfer between teams, see the hierarchy and activity log |
| **Sales Manager** | See their profile, the teams they lead and the Telecallers who report to them. Nothing else. |
| **Telecaller** | See their profile, reporting manager and team. Nothing else. |

Stack: Next.js 16 (App Router, server actions) · TypeScript · Tailwind CSS v4 · MongoDB (Atlas in production).

## How security works

- **No public sign-up.** Only an Admin creates accounts. The very first Admin is created with `scripts/create-admin.mjs`.
- **Passwords are never stored.** Only a salted scrypt hash is saved. Sign-in fails with the same message for an unknown number or a wrong password, and 5 wrong attempts lock the account for 15 minutes.
- **Sessions** are random 256-bit tokens in an HttpOnly cookie. The database keeps only their SHA-256, and they expire after 7 days. Deactivating an employee or resetting their password ends all their sessions at once.
- **Permissions are enforced on the server, not by hiding buttons.**
  - Every page and server action loads the user from the database and checks their role and active status (`requireRole`).
  - Every read goes through role-scoped functions in `src/lib/data/` (`scope.ts` decides which employees and teams a user may see).
  - Every write goes through `src/lib/services/admin.ts`, which re-checks that the actor is an active Admin, runs in a MongoDB transaction and writes an audit-log entry.
- **No role escalation.** Only Admins can change roles; an Admin cannot change their own role, and the last active Admin cannot be demoted or deactivated.
- **History is kept.** Team memberships and reporting-manager assignments are closed (`ended_at`), never deleted. Unique partial indexes allow only one active team and one active manager per person.

## Database

MongoDB collections: `profiles`, `teams`, `team_memberships`, `manager_assignments`, `audit_logs`, `sessions`. All ids are UUIDs. Indexes are created automatically on first connection (`src/lib/db/indexes.ts`). Transactions are used, so MongoDB must run as a replica set; Atlas always does.

## Local development

```bash
docker run -d --name ldp-mongo -p 27017:27017 mongo:8 --replSet rs0 --bind_ip_all
docker exec ldp-mongo mongosh --quiet --eval 'rs.initiate()'
cp .env.example .env.local
npm install
ADMIN_PASSWORD=Admin12345 npm run create-admin -- "Your Name" 9876543210
npm run dev
```

### Tests

`npm run test:e2e` drives the app in a real browser (Playwright) against an empty database and an Admin created as above. It covers all Phase 1 criteria plus the server-side security checks. Also run `npm run lint`, `npm run typecheck` and `npm run build`.

## Deploying (Render + MongoDB Atlas)

1. In MongoDB Atlas, create a free M0 cluster and a database user. Under **Network Access**, allow `0.0.0.0/0` (Render's free plan has no fixed IP).
2. Copy the connection string (`mongodb+srv://...`).
3. In the Render dashboard, open the service, then **Environment**, and add `MONGODB_URI` with that string. Render redeploys.
4. Create the first Admin from your computer: `MONGODB_URI="mongodb+srv://..." ADMIN_PASSWORD=... node scripts/create-admin.mjs "Your Name" 9876543210`.

`render.yaml` describes the service (Node 22, Singapore, free plan, health check `/login`).

## Project layout

```
src/
  proxy.ts                    signed-out redirect (cookie check only)
  app/(auth)/                 login, forgot password
  app/admin/                  Admin modules
  app/manager/, telecaller/   role dashboards
  app/account/                profile + change password (all roles)
  app/actions/                server actions (auth, employees, teams)
  lib/auth/                   password hashing, sessions, mobile numbers
  lib/db/                     MongoDB client, collection types, indexes
  lib/data/                   role-scoped reads
  lib/services/admin.ts       every Admin write: checked, transactional, audited
  components/                 UI kit, app shell, employee list
scripts/create-admin.mjs      bootstrap the first Admin
tests/e2e/phase1.mjs          browser end-to-end + security checks
```

## Phase 2 (not started)

Meeting session settings, LDP model settings and system settings appear in the Admin menu marked *Phase 2*, with no data behind them yet.
