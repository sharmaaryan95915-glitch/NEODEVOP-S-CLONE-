import "server-only";
import type { Filter } from "mongodb";
import { col, type TeamDoc } from "@/lib/db/schema";
import type { EmployeeRow, Option, TeamRow } from "./types";
import { escapeRegex, isAdmin, isUuid, restrictIds, viewer, visibleTeamIds, type Viewer } from "./scope";
import { listEmployees } from "./employees";

async function toRows({ db }: Viewer, teams: TeamDoc[]): Promise<TeamRow[]> {
  const [managers, counts] = await Promise.all([
    col.profiles(db)
      .find({ _id: { $in: teams.map((t) => t.manager_id).filter((x): x is string => Boolean(x)) } }, { projection: { full_name: 1 } })
      .toArray(),
    col.memberships(db)
      .aggregate<{ _id: string; n: number }>([
        { $match: { team_id: { $in: teams.map((t) => t._id) }, active: true } },
        { $group: { _id: "$team_id", n: { $sum: 1 } } },
      ])
      .toArray(),
  ]);
  const mgr = new Map(managers.map((m) => [m._id, m.full_name]));
  const count = new Map(counts.map((c) => [c._id, c.n]));
  return teams.map((t) => ({
    id: t._id,
    name: t.name,
    description: t.description,
    is_active: t.is_active,
    manager_id: t.manager_id,
    manager_name: t.manager_id ? (mgr.get(t.manager_id) ?? null) : null,
    member_count: count.get(t._id) ?? 0,
    created_at: t.created_at.toISOString(),
    updated_at: t.updated_at.toISOString(),
  }));
}

export async function listTeams(opts: { q?: string; activeOnly?: boolean } = {}): Promise<TeamRow[]> {
  const v = await viewer();
  if (!v) return [];
  const filter: Filter<TeamDoc> = {};
  const q = opts.q?.trim();
  if (q) filter.name = { $regex: escapeRegex(q), $options: "i" };
  if (opts.activeOnly) filter.is_active = true;
  const teams = await col.teams(v.db).find(restrictIds(filter, await visibleTeamIds(v))).sort({ name_key: 1 }).toArray();
  return toRows(v, teams);
}

export async function getTeam(id: string): Promise<TeamRow | null> {
  const v = await viewer();
  if (!v || !isUuid(id)) return null;
  const ids = await visibleTeamIds(v);
  if (ids !== "all" && !ids.includes(id)) return null;
  const t = await col.teams(v.db).findOne({ _id: id });
  return t ? (await toRows(v, [t]))[0]! : null;
}

/** Current members; listEmployees already limits them to what the viewer may see. */
export async function listTeamMembers(teamId: string): Promise<EmployeeRow[]> {
  return listEmployees({ team: teamId });
}

export type PastMember = { id: string; profile_id: string; full_name: string; started_at: string; ended_at: string };

export async function listPastMembers(teamId: string): Promise<PastMember[]> {
  const v = await viewer();
  if (!v || !isAdmin(v)) return [];
  const rows = await col.memberships(v.db).find({ team_id: teamId, active: false }).sort({ ended_at: -1 }).limit(50).toArray();
  const people = await col.profiles(v.db).find({ _id: { $in: rows.map((r) => r.profile_id) } }, { projection: { full_name: 1 } }).toArray();
  const name = new Map(people.map((p) => [p._id, p.full_name]));
  return rows.map((r) => ({
    id: r._id, profile_id: r.profile_id, full_name: name.get(r.profile_id) ?? "Former employee",
    started_at: r.started_at.toISOString(), ended_at: (r.ended_at ?? r.started_at).toISOString(),
  }));
}

export async function teamOptions(): Promise<Option[]> {
  const v = await viewer();
  if (!v || !isAdmin(v)) return [];
  const teams = await listTeams({ activeOnly: true });
  return teams.map((t) => ({ id: t.id, label: t.manager_name ? `${t.name} (${t.manager_name})` : t.name }));
}
