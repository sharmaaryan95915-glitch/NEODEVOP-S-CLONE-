import "server-only";
import type { PoolClient } from "pg";
import { getDb, one, rows, withTransaction } from "@/lib/db/client";
import type { ProfileRow, TeamDbRow } from "@/lib/db/schema";
import { AppError } from "@/lib/errors";
import { hashPassword } from "@/lib/auth/password";
import type { CurrentProfile } from "@/lib/auth/session";
import type { Role } from "@/lib/roles";

/*
 * Every write in Phase 1 goes through this module. Each operation:
 *   1. re-checks that the actor is an active Admin (from the database, not the cookie),
 *   2. validates the change against the business rules,
 *   3. runs in one transaction and writes an audit_logs entry.
 * The database repeats the key rules with constraints and triggers (db/schema.sql),
 * so a bug here still cannot store an invalid role, hierarchy or plain password.
 */

type Tx = { c: PoolClient; actorId: string };

async function adminTx<T>(actor: CurrentProfile, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return withTransaction(async (c) => {
    const me = await one<{ ok: boolean }>(c, "select (is_active and role = 'admin') as ok from profiles where id = $1 for share", [actor.id]);
    if (!me?.ok) throw new AppError("Only an active Admin can perform this action.");
    return fn({ c, actorId: actor.id });
  });
}

async function audit(tx: Tx, action: string, entityType: string, entityId: string | null, details: Record<string, unknown> = {}) {
  await tx.c.query(
    "insert into audit_logs (actor_id, action, entity_type, entity_id, details) values ($1, $2, $3, $4, $5)",
    [tx.actorId, action, entityType, entityId, details],
  );
}

const cleanName = (v: string) => v.trim().replace(/\s+/g, " ");

async function assertActiveManager(tx: Tx, id: string, field?: string, label = "Reporting manager") {
  const m = await one(tx.c, "select 1 from profiles where id = $1 and role = 'sales_manager' and is_active", [id]);
  if (!m) throw new AppError(`${label} must be an active Sales Manager.`, field);
}

/** Points a telecaller at a manager (or nobody), closing the old line. True if changed. */
async function setManagerLine(tx: Tx, telecallerId: string, managerId: string | null): Promise<boolean> {
  const current = await one<{ id: string; manager_id: string }>(
    tx.c, "select id, manager_id from manager_assignments where telecaller_id = $1 and ended_at is null for update", [telecallerId],
  );
  if ((current?.manager_id ?? null) === managerId) return false;
  if (managerId) await assertActiveManager(tx, managerId);
  if (current) {
    await tx.c.query("update manager_assignments set ended_at = now(), ended_by = $2 where id = $1", [current.id, tx.actorId]);
  }
  if (managerId) {
    await tx.c.query(
      "insert into manager_assignments (telecaller_id, manager_id, assigned_by) values ($1, $2, $3)",
      [telecallerId, managerId, tx.actorId],
    );
  }
  return true;
}

/** Moves a telecaller into a team (or out of all teams). Returns the previous team id. */
async function setTeam(tx: Tx, profileId: string, teamId: string | null): Promise<string | null> {
  const current = await one<{ id: string; team_id: string }>(
    tx.c, "select id, team_id from team_memberships where profile_id = $1 and ended_at is null for update", [profileId],
  );
  const prev = current?.team_id ?? null;
  if (prev === teamId) return prev;
  if (current) {
    await tx.c.query("update team_memberships set ended_at = now(), ended_by = $2 where id = $1", [current.id, tx.actorId]);
  }
  if (teamId) {
    await tx.c.query("insert into team_memberships (team_id, profile_id, assigned_by) values ($1, $2, $3)", [teamId, profileId, tx.actorId]);
  }
  return prev;
}

async function activeAdminCount(tx: Tx) {
  const r = await one<{ n: number }>(tx.c, "select count(*)::int as n from profiles where role = 'admin' and is_active");
  return r?.n ?? 0;
}

/** A Sales Manager still responsible for teams or people cannot be demoted or deactivated. */
async function assertManagerUnassigned(tx: Tx, managerId: string) {
  if (await one(tx.c, "select 1 from teams where manager_id = $1 limit 1", [managerId])) {
    throw new AppError("This Sales Manager still leads a team. Assign the team to another manager first.");
  }
  if (await one(tx.c, "select 1 from manager_assignments where manager_id = $1 and ended_at is null limit 1", [managerId])) {
    throw new AppError("Telecallers still report to this Sales Manager. Reassign them first.");
  }
}

async function getProfileTx(tx: Tx, id: string): Promise<ProfileRow> {
  const p = await one<ProfileRow>(tx.c, "select * from profiles where id = $1 for update", [id]);
  if (!p) throw new AppError("Employee not found.");
  return p;
}

const isUuid = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
function requireUuid(id: string | null | undefined, what = "Employee") {
  if (!id || !isUuid(id)) throw new AppError(`${what} not found.`);
}

// ---------------------------------------------------------------------------
// Employees
// ---------------------------------------------------------------------------

export async function createEmployee(
  actor: CurrentProfile,
  input: { full_name: string; mobile: string; role: Role; password: string; team_id: string | null; manager_id: string | null },
): Promise<string> {
  if (input.role !== "telecaller" && (input.team_id || input.manager_id)) {
    throw new AppError("Only Telecallers get a team and reporting manager here.", "role");
  }
  if (input.team_id) requireUuid(input.team_id, "Team");
  if (input.manager_id) requireUuid(input.manager_id, "Manager");
  const passwordHash = await hashPassword(input.password); // outside the transaction: it is slow on purpose
  return adminTx(actor, async (tx) => {
    if (await one(tx.c, "select 1 from profiles where mobile = $1", [input.mobile])) {
      throw new AppError("This mobile number is already registered.", "mobile");
    }
    const name = cleanName(input.full_name);
    const created = await one<{ id: string }>(
      tx.c,
      "insert into profiles (full_name, mobile, role, password_hash, created_by) values ($1, $2, $3, $4, $5) returning id",
      [name, input.mobile, input.role, passwordHash, tx.actorId],
    );
    const id = created!.id;

    let managerId = input.manager_id;
    if (input.team_id) {
      const team = await one<TeamDbRow>(tx.c, "select * from teams where id = $1 and is_active", [input.team_id]);
      if (!team) throw new AppError("Choose an active team.", "team_id");
      await setTeam(tx, id, team.id);
      managerId ??= team.manager_id;
    }
    if (managerId) await setManagerLine(tx, id, managerId);

    await audit(tx, "employee.created", "profile", id, {
      full_name: name, mobile: input.mobile, role: input.role, team_id: input.team_id, manager_id: managerId,
    });
    return id;
  });
}

export async function updateEmployee(actor: CurrentProfile, input: { id: string; full_name: string; mobile: string; role: Role }) {
  requireUuid(input.id);
  await adminTx(actor, async (tx) => {
    const old = await getProfileTx(tx, input.id);
    if (input.mobile !== old.mobile && (await one(tx.c, "select 1 from profiles where mobile = $1 and id <> $2", [input.mobile, old.id]))) {
      throw new AppError("This mobile number is already registered.", "mobile");
    }
    if (input.role !== old.role) {
      if (old.id === tx.actorId) throw new AppError("You cannot change your own role.", "role");
      if (old.role === "admin" && old.is_active && (await activeAdminCount(tx)) <= 1) {
        throw new AppError("At least one active Admin is required.", "role");
      }
      if (old.role === "sales_manager") await assertManagerUnassigned(tx, old.id);
      if (old.role === "telecaller") {
        await setTeam(tx, old.id, null);
        await setManagerLine(tx, old.id, null);
      }
    }
    const name = cleanName(input.full_name);
    await tx.c.query(
      "update profiles set full_name = $2, mobile = $3, role = $4, updated_at = now() where id = $1",
      [old.id, name, input.mobile, input.role],
    );
    await audit(tx, "employee.updated", "profile", old.id, {
      before: { full_name: old.full_name, mobile: old.mobile, role: old.role },
      after: { full_name: name, mobile: input.mobile, role: input.role },
    });
  });
}

export async function setEmployeeActive(actor: CurrentProfile, id: string, active: boolean) {
  requireUuid(id);
  await adminTx(actor, async (tx) => {
    const old = await getProfileTx(tx, id);
    if (old.is_active === active) return;
    if (!active) {
      if (old.id === tx.actorId) throw new AppError("You cannot deactivate your own account.");
      if (old.role === "admin" && (await activeAdminCount(tx)) <= 1) throw new AppError("At least one active Admin is required.");
      if (old.role === "sales_manager") await assertManagerUnassigned(tx, old.id);
      // Signed out everywhere, immediately
      await tx.c.query("delete from sessions where profile_id = $1", [old.id]);
    }
    await tx.c.query(
      "update profiles set is_active = $2, failed_logins = 0, locked_until = null, updated_at = now() where id = $1",
      [old.id, active],
    );
    await audit(tx, active ? "employee.activated" : "employee.deactivated", "profile", old.id, { full_name: old.full_name, role: old.role });
  });
}

export async function resetEmployeePassword(actor: CurrentProfile, id: string, password: string) {
  requireUuid(id);
  const passwordHash = await hashPassword(password);
  await adminTx(actor, async (tx) => {
    const p = await getProfileTx(tx, id);
    await tx.c.query(
      "update profiles set password_hash = $2, failed_logins = 0, locked_until = null, updated_at = now() where id = $1",
      [p.id, passwordHash],
    );
    await tx.c.query("delete from sessions where profile_id = $1", [p.id]);
    await audit(tx, "employee.password_reset", "profile", p.id, { full_name: p.full_name });
  });
}

export async function setReportingManager(actor: CurrentProfile, telecallerId: string, managerId: string | null) {
  requireUuid(telecallerId);
  if (managerId) requireUuid(managerId, "Manager");
  await adminTx(actor, async (tx) => {
    const t = await getProfileTx(tx, telecallerId);
    if (t.role !== "telecaller") throw new AppError("Reporting managers can only be set for Telecallers.");
    const old = await one<{ manager_id: string }>(
      tx.c, "select manager_id from manager_assignments where telecaller_id = $1 and ended_at is null", [t.id],
    );
    if (await setManagerLine(tx, t.id, managerId)) {
      await audit(tx, "employee.manager_changed", "profile", t.id, {
        full_name: t.full_name, from_manager_id: old?.manager_id ?? null, to_manager_id: managerId,
      });
    }
  });
}

// ---------------------------------------------------------------------------
// Teams
// ---------------------------------------------------------------------------

export async function createTeam(actor: CurrentProfile, input: { name: string; description: string; manager_id: string | null }) {
  if (input.manager_id) requireUuid(input.manager_id, "Manager");
  return adminTx(actor, async (tx) => {
    const name = cleanName(input.name);
    if (await one(tx.c, "select 1 from teams where lower(name) = lower($1)", [name])) {
      throw new AppError("A team with this name already exists.", "name");
    }
    if (input.manager_id) await assertActiveManager(tx, input.manager_id, "manager_id", "Team manager");
    const created = await one<{ id: string }>(
      tx.c,
      "insert into teams (name, description, manager_id, created_by) values ($1, $2, $3, $4) returning id",
      [name, input.description.trim() || null, input.manager_id, tx.actorId],
    );
    await audit(tx, "team.created", "team", created!.id, { name, manager_id: input.manager_id });
    return created!.id;
  });
}

/** When the manager changes, every current member moves to report to the new manager. */
export async function updateTeam(
  actor: CurrentProfile,
  input: { id: string; name: string; description: string; manager_id: string | null; is_active: boolean },
) {
  requireUuid(input.id, "Team");
  if (input.manager_id) requireUuid(input.manager_id, "Manager");
  await adminTx(actor, async (tx) => {
    const old = await one<TeamDbRow>(tx.c, "select * from teams where id = $1 for update", [input.id]);
    if (!old) throw new AppError("Team not found.");
    const name = cleanName(input.name);
    if (await one(tx.c, "select 1 from teams where lower(name) = lower($1) and id <> $2", [name, old.id])) {
      throw new AppError("A team with this name already exists.", "name");
    }
    if (input.manager_id !== old.manager_id && input.manager_id) {
      await assertActiveManager(tx, input.manager_id, "manager_id", "Team manager");
    }
    const members = await rows<{ profile_id: string }>(
      tx.c, "select profile_id from team_memberships where team_id = $1 and ended_at is null", [old.id],
    );
    if (!input.is_active && members.length > 0) {
      throw new AppError("Move all members out of this team before deactivating it.", "is_active");
    }
    await tx.c.query(
      "update teams set name = $2, description = $3, manager_id = $4, is_active = $5, updated_at = now() where id = $1",
      [old.id, name, input.description.trim() || null, input.manager_id, input.is_active],
    );
    let moved = 0;
    if (input.manager_id !== old.manager_id) {
      for (const m of members) if (await setManagerLine(tx, m.profile_id, input.manager_id)) moved++;
    }
    await audit(tx, "team.updated", "team", old.id, {
      before: { name: old.name, description: old.description, manager_id: old.manager_id, is_active: old.is_active },
      after: { name, description: input.description, manager_id: input.manager_id, is_active: input.is_active },
      members_reassigned: moved,
    });
  });
}

/** Adds telecallers to a team, transferring them from any previous team. Returns how many moved. */
export async function assignToTeam(actor: CurrentProfile, teamId: string, profileIds: string[]): Promise<number> {
  requireUuid(teamId, "Team");
  profileIds.forEach((id) => requireUuid(id));
  return adminTx(actor, async (tx) => {
    const team = await one<TeamDbRow>(tx.c, "select * from teams where id = $1 for share", [teamId]);
    if (!team) throw new AppError("Team not found.");
    if (!team.is_active) throw new AppError("Cannot add members to an inactive team.");
    let count = 0;
    for (const pid of new Set(profileIds)) {
      const p = await getProfileTx(tx, pid);
      if (p.role !== "telecaller") throw new AppError("Only Telecallers can be added to a team.");
      const prev = await setTeam(tx, p.id, team.id);
      if (prev === team.id) continue;
      if (team.manager_id) await setManagerLine(tx, p.id, team.manager_id);
      await audit(tx, prev ? "team.member_transferred" : "team.member_added", "profile", p.id, {
        full_name: p.full_name, from_team_id: prev, to_team_id: team.id, manager_id: team.manager_id,
      });
      count++;
    }
    return count;
  });
}

/** Removes a telecaller from their team; their reporting manager is kept. */
export async function removeFromTeam(actor: CurrentProfile, profileId: string) {
  requireUuid(profileId);
  await adminTx(actor, async (tx) => {
    const p = await getProfileTx(tx, profileId);
    const prev = await setTeam(tx, p.id, null);
    if (prev) await audit(tx, "team.member_removed", "profile", p.id, { full_name: p.full_name, from_team_id: prev });
  });
}

/** Changes only a team's Sales Manager; every current member's reporting line follows. */
export async function setTeamManager(actor: CurrentProfile, teamId: string, managerId: string | null) {
  requireUuid(teamId, "Team");
  const pool = await getDb();
  const t = await one<TeamDbRow>(pool, "select * from teams where id = $1", [teamId]);
  if (!t) throw new AppError("Team not found.");
  await updateTeam(actor, {
    id: t.id, name: t.name, description: t.description ?? "", manager_id: managerId, is_active: t.is_active,
  });
}
