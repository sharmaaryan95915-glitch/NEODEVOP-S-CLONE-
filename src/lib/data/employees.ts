import "server-only";
import type { Filter } from "mongodb";
import { col, type ProfileDoc } from "@/lib/db/schema";
import { isRole, type Role } from "@/lib/roles";
import type { EmployeeRow, ManagerHistory, MembershipHistory, Option } from "./types";
import {
  PUBLIC_PROFILE, escapeRegex, isAdmin, isUuid, iso, restrictIds, viewer, visibleProfileIds,
  type SafeProfile, type Viewer,
} from "./scope";

export type EmployeeFilters = { q?: string; role?: string; status?: string; team?: string };

/** Adds current team and reporting manager to each profile. */
async function toRows({ db }: Viewer, profiles: SafeProfile[]): Promise<EmployeeRow[]> {
  const ids = profiles.map((p) => p._id);
  const [memberships, assignments] = await Promise.all([
    col.memberships(db).find({ profile_id: { $in: ids }, active: true }).toArray(),
    col.assignments(db).find({ telecaller_id: { $in: ids }, active: true }).toArray(),
  ]);
  const [teams, managers] = await Promise.all([
    col.teams(db).find({ _id: { $in: memberships.map((m) => m.team_id) } }, { projection: { name: 1 } }).toArray(),
    col.profiles(db).find({ _id: { $in: assignments.map((a) => a.manager_id) } }, { projection: { full_name: 1 } }).toArray(),
  ]);
  const teamOf = new Map(memberships.map((m) => [m.profile_id, m.team_id]));
  const teamName = new Map(teams.map((t) => [t._id, t.name]));
  const mgrOf = new Map(assignments.map((a) => [a.telecaller_id, a.manager_id]));
  const mgrName = new Map(managers.map((m) => [m._id, m.full_name]));

  return profiles.map((p) => {
    const teamId = teamOf.get(p._id) ?? null;
    const managerId = mgrOf.get(p._id) ?? null;
    return {
      id: p._id,
      full_name: p.full_name,
      mobile: p.mobile,
      role: p.role,
      is_active: p.is_active,
      last_login_at: iso(p.last_login_at),
      created_at: p.created_at.toISOString(),
      updated_at: p.updated_at.toISOString(),
      team_id: teamId,
      team_name: teamId ? (teamName.get(teamId) ?? null) : null,
      manager_id: managerId,
      manager_name: managerId ? (mgrName.get(managerId) ?? null) : null,
    };
  });
}

/** Employees the signed-in user may see, filtered and sorted by name. */
export async function listEmployees(filters: EmployeeFilters = {}): Promise<EmployeeRow[]> {
  const v = await viewer();
  if (!v) return [];
  const filter: Filter<ProfileDoc> = {};

  const q = filters.q?.trim();
  if (q) {
    const digits = q.replace(/\D/g, "");
    const byName = { full_name: { $regex: escapeRegex(q), $options: "i" } };
    filter.$or = digits.length >= 3 ? [byName, { mobile: { $regex: escapeRegex(digits) } }] : [byName];
  }
  if (filters.role && isRole(filters.role)) filter.role = filters.role;
  if (filters.status === "active") filter.is_active = true;
  if (filters.status === "inactive") filter.is_active = false;

  let ids = await visibleProfileIds(v);
  if (filters.team) {
    const inTeam = filters.team === "none" ? null : filters.team;
    const members = await col.memberships(v.db).find({ active: true }, { projection: { profile_id: 1, team_id: 1 } }).toArray();
    const teamMembers = new Set(members.filter((m) => inTeam === null || m.team_id === inTeam).map((m) => m.profile_id));
    if (inTeam === null) {
      filter._id = { $nin: [...teamMembers] };
    } else {
      ids = ids === "all" ? [...teamMembers] : ids.filter((id) => teamMembers.has(id));
    }
  }

  const profiles = await col.profiles(v.db)
    .find(restrictIds(filter, ids), { projection: PUBLIC_PROFILE, collation: { locale: "en" } })
    .sort({ full_name: 1 })
    .limit(500)
    .toArray();
  return toRows(v, profiles);
}

export async function getEmployee(id: string): Promise<EmployeeRow | null> {
  const v = await viewer();
  if (!v || !isUuid(id)) return null;
  const ids = await visibleProfileIds(v);
  if (ids !== "all" && !ids.includes(id)) return null;
  const p = await col.profiles(v.db).findOne({ _id: id }, { projection: PUBLIC_PROFILE });
  return p ? (await toRows(v, [p]))[0]! : null;
}

/** Active employees of a role, for Admin dropdowns. */
export async function listActiveByRole(role: Role): Promise<Option[]> {
  const v = await viewer();
  if (!v || !isAdmin(v)) return [];
  const rows = await col.profiles(v.db)
    .find({ role, is_active: true }, { projection: { full_name: 1 }, collation: { locale: "en" } })
    .sort({ full_name: 1 })
    .toArray();
  return rows.map((p) => ({ id: p._id, label: p.full_name }));
}

export async function getMembershipHistory(profileId: string): Promise<MembershipHistory[]> {
  const v = await viewer();
  if (!v || (!isAdmin(v) && v.me.id !== profileId)) return [];
  const rows = await col.memberships(v.db).find({ profile_id: profileId }).sort({ started_at: -1 }).toArray();
  const teams = await col.teams(v.db).find({ _id: { $in: rows.map((r) => r.team_id) } }, { projection: { name: 1 } }).toArray();
  const name = new Map(teams.map((t) => [t._id, t.name]));
  return rows.map((r) => ({
    id: r._id, team_id: r.team_id, team_name: name.get(r.team_id) ?? "Unknown team",
    started_at: r.started_at.toISOString(), ended_at: iso(r.ended_at),
  }));
}

export async function getManagerHistory(telecallerId: string): Promise<ManagerHistory[]> {
  const v = await viewer();
  if (!v || (!isAdmin(v) && v.me.id !== telecallerId)) return [];
  const rows = await col.assignments(v.db).find({ telecaller_id: telecallerId }).sort({ started_at: -1 }).toArray();
  const mgrs = await col.profiles(v.db).find({ _id: { $in: rows.map((r) => r.manager_id) } }, { projection: { full_name: 1 } }).toArray();
  const name = new Map(mgrs.map((m) => [m._id, m.full_name]));
  return rows.map((r) => ({
    id: r._id, manager_id: r.manager_id, manager_name: name.get(r.manager_id) ?? "Former manager",
    started_at: r.started_at.toISOString(), ended_at: iso(r.ended_at),
  }));
}

/** A telecaller's own reporting manager: name and mobile only. */
export async function getMyManager(): Promise<{ id: string; full_name: string; mobile: string; since: string } | null> {
  const v = await viewer();
  if (!v || !v.me.is_active) return null;
  const a = await col.assignments(v.db).findOne({ telecaller_id: v.me.id, active: true });
  if (!a) return null;
  const m = await col.profiles(v.db).findOne({ _id: a.manager_id }, { projection: { full_name: 1, mobile: 1 } });
  return m ? { id: m._id, full_name: m.full_name, mobile: m.mobile, since: a.started_at.toISOString() } : null;
}

export async function countEmployees() {
  const v = await viewer();
  const empty = { total: 0, active: 0, inactive: 0, admin: 0, sales_manager: 0, telecaller: 0 };
  if (!v || !isAdmin(v)) return empty;
  const rows = await col.profiles(v.db).find({}, { projection: { role: 1, is_active: 1 } }).toArray();
  return {
    total: rows.length,
    active: rows.filter((r) => r.is_active).length,
    inactive: rows.filter((r) => !r.is_active).length,
    admin: rows.filter((r) => r.role === "admin" && r.is_active).length,
    sales_manager: rows.filter((r) => r.role === "sales_manager" && r.is_active).length,
    telecaller: rows.filter((r) => r.role === "telecaller" && r.is_active).length,
  };
}
