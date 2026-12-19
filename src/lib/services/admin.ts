import "server-only";
import { randomUUID } from "node:crypto";
import type { ClientSession, Db } from "mongodb";
import { getDb, withTransaction } from "@/lib/db/client";
import { col, type ProfileDoc } from "@/lib/db/schema";
import { AppError } from "@/lib/errors";
import { hashPassword } from "@/lib/auth/password";
import type { CurrentProfile } from "@/lib/auth/session";
import type { Role } from "@/lib/roles";

/*
 * Every write in Phase 1 goes through this module. Each operation:
 *   1. re-checks that the actor is an active Admin (from the database, not the cookie),
 *   2. validates the change against the business rules,
 *   3. runs in a transaction and writes an audit_logs entry.
 * MongoDB has no row-level security, so these checks are the boundary.
 */

type Tx = { db: Db; s: ClientSession; actorId: string };

async function assertAdmin(db: Db, actor: CurrentProfile, s?: ClientSession) {
  const me = await col.profiles(db).findOne({ _id: actor.id }, { session: s });
  if (!me || !me.is_active || me.role !== "admin") {
    throw new AppError("Only an active Admin can perform this action.");
  }
}

async function adminTx<T>(actor: CurrentProfile, fn: (tx: Tx) => Promise<T>): Promise<T> {
  const db = await getDb();
  return withTransaction(async (s) => {
    await assertAdmin(db, actor, s);
    return fn({ db, s, actorId: actor.id });
  });
}

async function audit(tx: Tx, action: string, entityType: string, entityId: string | null, details: Record<string, unknown> = {}) {
  await col.audit(tx.db).insertOne(
    { _id: randomUUID(), actor_id: tx.actorId, action, entity_type: entityType, entity_id: entityId, details, created_at: new Date() },
    { session: tx.s },
  );
}

const cleanName = (v: string) => v.trim().replace(/\s+/g, " ");

async function activeManager(tx: Tx, id: string) {
  const m = await col.profiles(tx.db).findOne({ _id: id, role: "sales_manager", is_active: true }, { session: tx.s });
  if (!m) throw new AppError("Reporting manager must be an active Sales Manager.");
  return m;
}

/** Points a telecaller at a manager (or nobody), closing the old line. True if changed. */
async function setManagerLine(tx: Tx, telecallerId: string, managerId: string | null): Promise<boolean> {
  const current = await col.assignments(tx.db).findOne({ telecaller_id: telecallerId, active: true }, { session: tx.s });
  if ((current?.manager_id ?? null) === managerId) return false;
  if (managerId) await activeManager(tx, managerId);
  const now = new Date();
  if (current) {
    await col.assignments(tx.db).updateOne(
      { _id: current._id },
      { $set: { active: false, ended_at: now, ended_by: tx.actorId } },
      { session: tx.s },
    );
  }
  if (managerId) {
    await col.assignments(tx.db).insertOne(
      { _id: randomUUID(), telecaller_id: telecallerId, manager_id: managerId, active: true, started_at: now, ended_at: null, assigned_by: tx.actorId, ended_by: null },
      { session: tx.s },
    );
  }
  return true;
}

/** Moves a telecaller into a team (or out of all teams). Returns the previous team id. */
async function setTeam(tx: Tx, profileId: string, teamId: string | null): Promise<string | null> {
  const current = await col.memberships(tx.db).findOne({ profile_id: profileId, active: true }, { session: tx.s });
  const prev = current?.team_id ?? null;
  if (prev === teamId) return prev;
  const now = new Date();
  if (current) {
    await col.memberships(tx.db).updateOne(
      { _id: current._id },
      { $set: { active: false, ended_at: now, ended_by: tx.actorId } },
      { session: tx.s },
    );
  }
  if (teamId) {
    await col.memberships(tx.db).insertOne(
      { _id: randomUUID(), team_id: teamId, profile_id: profileId, active: true, started_at: now, ended_at: null, assigned_by: tx.actorId, ended_by: null },
      { session: tx.s },
    );
  }
  return prev;
}

async function activeAdminCount(tx: Tx) {
  return col.profiles(tx.db).countDocuments({ role: "admin", is_active: true }, { session: tx.s });
}

/** A Sales Manager still responsible for teams or people cannot be demoted or deactivated. */
async function assertManagerUnassigned(tx: Tx, managerId: string) {
  if (await col.teams(tx.db).findOne({ manager_id: managerId }, { session: tx.s })) {
    throw new AppError("This Sales Manager still leads a team. Assign the team to another manager first.");
  }
  if (await col.assignments(tx.db).findOne({ manager_id: managerId, active: true }, { session: tx.s })) {
    throw new AppError("Telecallers still report to this Sales Manager. Reassign them first.");
  }
}

async function getProfileTx(tx: Tx, id: string): Promise<ProfileDoc> {
  const p = await col.profiles(tx.db).findOne({ _id: id }, { session: tx.s });
  if (!p) throw new AppError("Employee not found.");
  return p;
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
  const passwordHash = await hashPassword(input.password); // outside the transaction: it is slow on purpose
  return adminTx(actor, async (tx) => {
    if (await col.profiles(tx.db).findOne({ mobile: input.mobile }, { session: tx.s })) {
      throw new AppError("This mobile number is already registered.", "mobile");
    }
    const id = randomUUID();
    const now = new Date();
    await col.profiles(tx.db).insertOne(
      {
        _id: id, full_name: cleanName(input.full_name), mobile: input.mobile, role: input.role, is_active: true,
        password_hash: passwordHash, failed_logins: 0, locked_until: null, last_login_at: null,
        created_by: tx.actorId, created_at: now, updated_at: now,
      },
      { session: tx.s },
    );

    let managerId = input.manager_id;
    if (input.team_id) {
      const team = await col.teams(tx.db).findOne({ _id: input.team_id, is_active: true }, { session: tx.s });
      if (!team) throw new AppError("Choose an active team.", "team_id");
      await setTeam(tx, id, team._id);
      managerId ??= team.manager_id;
    }
    if (managerId) await setManagerLine(tx, id, managerId);

    await audit(tx, "employee.created", "profile", id, {
      full_name: cleanName(input.full_name), mobile: input.mobile, role: input.role, team_id: input.team_id, manager_id: managerId,
    });
    return id;
  });
}

export async function updateEmployee(actor: CurrentProfile, input: { id: string; full_name: string; mobile: string; role: Role }) {
  await adminTx(actor, async (tx) => {
    const old = await getProfileTx(tx, input.id);
    if (input.mobile !== old.mobile && (await col.profiles(tx.db).findOne({ mobile: input.mobile, _id: { $ne: old._id } }, { session: tx.s }))) {
      throw new AppError("This mobile number is already registered.", "mobile");
    }
    if (input.role !== old.role) {
      if (old._id === tx.actorId) throw new AppError("You cannot change your own role.", "role");
      if (old.role === "admin" && old.is_active && (await activeAdminCount(tx)) <= 1) {
        throw new AppError("At least one active Admin is required.", "role");
      }
      if (old.role === "sales_manager") await assertManagerUnassigned(tx, old._id);
      if (old.role === "telecaller") {
        await setTeam(tx, old._id, null);
        await setManagerLine(tx, old._id, null);
      }
    }
    await col.profiles(tx.db).updateOne(
      { _id: old._id },
      { $set: { full_name: cleanName(input.full_name), mobile: input.mobile, role: input.role, updated_at: new Date() } },
      { session: tx.s },
    );
    await audit(tx, "employee.updated", "profile", old._id, {
      before: { full_name: old.full_name, mobile: old.mobile, role: old.role },
      after: { full_name: cleanName(input.full_name), mobile: input.mobile, role: input.role },
    });
  });
}

export async function setEmployeeActive(actor: CurrentProfile, id: string, active: boolean) {
  await adminTx(actor, async (tx) => {
    const old = await getProfileTx(tx, id);
    if (old.is_active === active) return;
    if (!active) {
      if (old._id === tx.actorId) throw new AppError("You cannot deactivate your own account.");
      if (old.role === "admin" && (await activeAdminCount(tx)) <= 1) throw new AppError("At least one active Admin is required.");
      if (old.role === "sales_manager") await assertManagerUnassigned(tx, old._id);
      // Signed out everywhere, immediately
      await col.sessions(tx.db).deleteMany({ user_id: old._id }, { session: tx.s });
    }
    await col.profiles(tx.db).updateOne(
      { _id: old._id },
      { $set: { is_active: active, failed_logins: 0, locked_until: null, updated_at: new Date() } },
      { session: tx.s },
    );
    await audit(tx, active ? "employee.activated" : "employee.deactivated", "profile", old._id, { full_name: old.full_name, role: old.role });
  });
}

export async function resetEmployeePassword(actor: CurrentProfile, id: string, password: string) {
  const passwordHash = await hashPassword(password);
  await adminTx(actor, async (tx) => {
    const p = await getProfileTx(tx, id);
    await col.profiles(tx.db).updateOne(
      { _id: p._id },
      { $set: { password_hash: passwordHash, failed_logins: 0, locked_until: null, updated_at: new Date() } },
      { session: tx.s },
    );
    await col.sessions(tx.db).deleteMany({ user_id: p._id }, { session: tx.s });
    await audit(tx, "employee.password_reset", "profile", p._id, { full_name: p.full_name });
  });
}

export async function setReportingManager(actor: CurrentProfile, telecallerId: string, managerId: string | null) {
  await adminTx(actor, async (tx) => {
    const t = await getProfileTx(tx, telecallerId);
    if (t.role !== "telecaller") throw new AppError("Reporting managers can only be set for Telecallers.");
    const old = await col.assignments(tx.db).findOne({ telecaller_id: t._id, active: true }, { session: tx.s });
    if (await setManagerLine(tx, t._id, managerId)) {
      await audit(tx, "employee.manager_changed", "profile", t._id, {
        full_name: t.full_name, from_manager_id: old?.manager_id ?? null, to_manager_id: managerId,
      });
    }
  });
}

// ---------------------------------------------------------------------------
// Teams
// ---------------------------------------------------------------------------

async function assertTeamManager(tx: Tx, managerId: string | null) {
  if (managerId) {
    const m = await col.profiles(tx.db).findOne({ _id: managerId, role: "sales_manager", is_active: true }, { session: tx.s });
    if (!m) throw new AppError("Team manager must be an active Sales Manager.", "manager_id");
  }
}

export async function createTeam(actor: CurrentProfile, input: { name: string; description: string; manager_id: string | null }) {
  return adminTx(actor, async (tx) => {
    const name = cleanName(input.name);
    if (await col.teams(tx.db).findOne({ name_key: name.toLowerCase() }, { session: tx.s })) {
      throw new AppError("A team with this name already exists.", "name");
    }
    await assertTeamManager(tx, input.manager_id);
    const id = randomUUID();
    const now = new Date();
    await col.teams(tx.db).insertOne(
      {
        _id: id, name, name_key: name.toLowerCase(), description: input.description.trim() || null,
        manager_id: input.manager_id, is_active: true, created_by: tx.actorId, created_at: now, updated_at: now,
      },
      { session: tx.s },
    );
    await audit(tx, "team.created", "team", id, { name, manager_id: input.manager_id });
    return id;
  });
}

/** When the manager changes, every current member moves to report to the new manager. */
export async function updateTeam(
  actor: CurrentProfile,
  input: { id: string; name: string; description: string; manager_id: string | null; is_active: boolean },
) {
  await adminTx(actor, async (tx) => {
    const old = await col.teams(tx.db).findOne({ _id: input.id }, { session: tx.s });
    if (!old) throw new AppError("Team not found.");
    const name = cleanName(input.name);
    if (name.toLowerCase() !== old.name_key && (await col.teams(tx.db).findOne({ name_key: name.toLowerCase() }, { session: tx.s }))) {
      throw new AppError("A team with this name already exists.", "name");
    }
    if (input.manager_id !== old.manager_id) await assertTeamManager(tx, input.manager_id);
    const members = await col.memberships(tx.db).find({ team_id: old._id, active: true }, { session: tx.s }).toArray();
    if (!input.is_active && members.length > 0) {
      throw new AppError("Move all members out of this team before deactivating it.", "is_active");
    }
    await col.teams(tx.db).updateOne(
      { _id: old._id },
      { $set: { name, name_key: name.toLowerCase(), description: input.description.trim() || null, manager_id: input.manager_id, is_active: input.is_active, updated_at: new Date() } },
      { session: tx.s },
    );
    let moved = 0;
    if (input.manager_id !== old.manager_id) {
      for (const m of members) if (await setManagerLine(tx, m.profile_id, input.manager_id)) moved++;
    }
    await audit(tx, "team.updated", "team", old._id, {
      before: { name: old.name, description: old.description, manager_id: old.manager_id, is_active: old.is_active },
      after: { name, description: input.description, manager_id: input.manager_id, is_active: input.is_active },
      members_reassigned: moved,
    });
  });
}

/** Adds telecallers to a team, transferring them from any previous team. Returns how many moved. */
export async function assignToTeam(actor: CurrentProfile, teamId: string, profileIds: string[]): Promise<number> {
  return adminTx(actor, async (tx) => {
    const team = await col.teams(tx.db).findOne({ _id: teamId }, { session: tx.s });
    if (!team) throw new AppError("Team not found.");
    if (!team.is_active) throw new AppError("Cannot add members to an inactive team.");
    let count = 0;
    for (const pid of new Set(profileIds)) {
      const p = await getProfileTx(tx, pid);
      if (p.role !== "telecaller") throw new AppError("Only Telecallers can be added to a team.");
      const prev = await setTeam(tx, p._id, team._id);
      if (prev === team._id) continue;
      if (team.manager_id) await setManagerLine(tx, p._id, team.manager_id);
      await audit(tx, prev ? "team.member_transferred" : "team.member_added", "profile", p._id, {
        full_name: p.full_name, from_team_id: prev, to_team_id: team._id, manager_id: team.manager_id,
      });
      count++;
    }
    return count;
  });
}

/** Removes a telecaller from their team; their reporting manager is kept. */
export async function removeFromTeam(actor: CurrentProfile, profileId: string) {
  await adminTx(actor, async (tx) => {
    const p = await getProfileTx(tx, profileId);
    const prev = await setTeam(tx, p._id, null);
    if (prev) await audit(tx, "team.member_removed", "profile", p._id, { full_name: p.full_name, from_team_id: prev });
  });
}
