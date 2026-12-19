import "server-only";
import { one, rows } from "@/lib/db/client";
import type { EmployeeRow, Option, TeamRow } from "./types";
import { idsParam, isAdmin, isUuid, likeEscape, viewer, visibleTeamIds } from "./scope";
import { listEmployees } from "./employees";

type DbTeam = {
  id: string; name: string; description: string | null; is_active: boolean;
  manager_id: string | null; manager_name: string | null; member_count: number; created_at: Date; updated_at: Date;
};

const TEAM_SELECT = `
  select t.id, t.name, t.description, t.is_active, t.manager_id, mp.full_name as manager_name,
         (select count(*)::int from team_memberships m where m.team_id = t.id and m.ended_at is null) as member_count,
         t.created_at, t.updated_at
    from teams t left join profiles mp on mp.id = t.manager_id`;

const toRow = (t: DbTeam): TeamRow => ({ ...t, created_at: t.created_at.toISOString(), updated_at: t.updated_at.toISOString() });

export async function listTeams(opts: { q?: string; activeOnly?: boolean } = {}): Promise<TeamRow[]> {
  const v = await viewer();
  if (!v) return [];
  const q = opts.q?.trim();
  const r = await rows<DbTeam>(
    v.db,
    `${TEAM_SELECT}
     where ($1::uuid[] is null or t.id = any($1))
       and ($2::text is null or t.name ilike $2)
       and (not $3 or t.is_active)
     order by lower(t.name)`,
    [idsParam(await visibleTeamIds(v)), q ? `%${likeEscape(q)}%` : null, Boolean(opts.activeOnly)],
  );
  return r.map(toRow);
}

export async function getTeam(id: string): Promise<TeamRow | null> {
  const v = await viewer();
  if (!v || !isUuid(id)) return null;
  const ids = await visibleTeamIds(v);
  if (ids !== "all" && !ids.includes(id)) return null;
  const t = await one<DbTeam>(v.db, `${TEAM_SELECT} where t.id = $1`, [id]);
  return t ? toRow(t) : null;
}

/** Current members; listEmployees already limits them to what the viewer may see. */
export async function listTeamMembers(teamId: string): Promise<EmployeeRow[]> {
  if (!isUuid(teamId)) return [];
  return listEmployees({ team: teamId });
}

export type PastMember = { id: string; profile_id: string; full_name: string; started_at: string; ended_at: string };

export async function listPastMembers(teamId: string): Promise<PastMember[]> {
  const v = await viewer();
  if (!v || !isAdmin(v) || !isUuid(teamId)) return [];
  const r = await rows<{ id: string; profile_id: string; full_name: string; started_at: Date; ended_at: Date }>(
    v.db,
    `select m.id, m.profile_id, p.full_name, m.started_at, m.ended_at
       from team_memberships m join profiles p on p.id = m.profile_id
      where m.team_id = $1 and m.ended_at is not null
      order by m.ended_at desc limit 50`,
    [teamId],
  );
  return r.map((x) => ({ ...x, started_at: x.started_at.toISOString(), ended_at: x.ended_at.toISOString() }));
}

export async function teamOptions(): Promise<Option[]> {
  const v = await viewer();
  if (!v || !isAdmin(v)) return [];
  const teams = await listTeams({ activeOnly: true });
  return teams.map((t) => ({ id: t.id, label: t.manager_name ? `${t.name} (${t.manager_name})` : t.name }));
}
