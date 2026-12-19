import "server-only";
import { one, rows } from "@/lib/db/client";
import { PUBLIC_PROFILE_COLUMNS } from "@/lib/db/schema";
import { isRole, type Role } from "@/lib/roles";
import type { EmployeeRow, ManagerHistory, MembershipHistory, Option } from "./types";
import { idsParam, isAdmin, isUuid, iso, likeEscape, viewer, visibleProfileIds } from "./scope";

export type EmployeeFilters = { q?: string; role?: string; status?: string; team?: string };

type DbEmployee = {
  id: string; full_name: string; mobile: string; role: Role; is_active: boolean;
  last_login_at: Date | null; created_at: Date; updated_at: Date;
  team_id: string | null; team_name: string | null; manager_id: string | null; manager_name: string | null;
};

// Profile + current team + current reporting manager
const EMPLOYEE_SELECT = `
  select ${PUBLIC_PROFILE_COLUMNS},
         m.team_id, t.name as team_name, a.manager_id, mp.full_name as manager_name
    from profiles p
    left join team_memberships m on m.profile_id = p.id and m.ended_at is null
    left join teams t on t.id = m.team_id
    left join manager_assignments a on a.telecaller_id = p.id and a.ended_at is null
    left join profiles mp on mp.id = a.manager_id`;

const toRow = (r: DbEmployee): EmployeeRow => ({
  ...r,
  last_login_at: iso(r.last_login_at),
  created_at: r.created_at.toISOString(),
  updated_at: r.updated_at.toISOString(),
});

/** Employees the signed-in user may see, filtered and sorted by name. */
export async function listEmployees(filters: EmployeeFilters = {}): Promise<EmployeeRow[]> {
  const v = await viewer();
  if (!v) return [];
  const q = filters.q?.trim() || null;
  const digits = q ? q.replace(/\D/g, "") : "";
  const team = filters.team || null;

  const r = await rows<DbEmployee>(
    v.db,
    `${EMPLOYEE_SELECT}
     where ($1::uuid[] is null or p.id = any($1))
       and ($2::text is null or p.full_name ilike $2 or ($3::text is not null and p.mobile like $3))
       and ($4::text is null or p.role = $4)
       and ($5::boolean is null or p.is_active = $5)
       and ($6::text is null or ($6 = 'none' and m.team_id is null) or m.team_id::text = $6)
     order by lower(p.full_name), p.id
     limit 500`,
    [
      idsParam(await visibleProfileIds(v)),
      q ? `%${likeEscape(q)}%` : null,
      digits.length >= 3 ? `%${digits}%` : null,
      filters.role && isRole(filters.role) ? filters.role : null,
      filters.status === "active" ? true : filters.status === "inactive" ? false : null,
      team,
    ],
  );
  return r.map(toRow);
}

export async function getEmployee(id: string): Promise<EmployeeRow | null> {
  const v = await viewer();
  if (!v || !isUuid(id)) return null;
  const ids = await visibleProfileIds(v);
  if (ids !== "all" && !ids.includes(id)) return null;
  const r = await one<DbEmployee>(v.db, `${EMPLOYEE_SELECT} where p.id = $1`, [id]);
  return r ? toRow(r) : null;
}

/** Active employees of a role, for Admin dropdowns. */
export async function listActiveByRole(role: Role): Promise<Option[]> {
  const v = await viewer();
  if (!v || !isAdmin(v)) return [];
  const r = await rows<{ id: string; full_name: string }>(
    v.db, "select id, full_name from profiles where role = $1 and is_active order by lower(full_name)", [role],
  );
  return r.map((p) => ({ id: p.id, label: p.full_name }));
}

export async function getMembershipHistory(profileId: string): Promise<MembershipHistory[]> {
  const v = await viewer();
  if (!v || !isUuid(profileId) || (!isAdmin(v) && v.me.id !== profileId)) return [];
  const r = await rows<{ id: string; team_id: string; team_name: string; started_at: Date; ended_at: Date | null }>(
    v.db,
    `select m.id, m.team_id, t.name as team_name, m.started_at, m.ended_at
       from team_memberships m join teams t on t.id = m.team_id
      where m.profile_id = $1 order by m.started_at desc`,
    [profileId],
  );
  return r.map((x) => ({ ...x, started_at: x.started_at.toISOString(), ended_at: iso(x.ended_at) }));
}

export async function getManagerHistory(telecallerId: string): Promise<ManagerHistory[]> {
  const v = await viewer();
  if (!v || !isUuid(telecallerId) || (!isAdmin(v) && v.me.id !== telecallerId)) return [];
  const r = await rows<{ id: string; manager_id: string; manager_name: string; started_at: Date; ended_at: Date | null }>(
    v.db,
    `select a.id, a.manager_id, p.full_name as manager_name, a.started_at, a.ended_at
       from manager_assignments a join profiles p on p.id = a.manager_id
      where a.telecaller_id = $1 order by a.started_at desc`,
    [telecallerId],
  );
  return r.map((x) => ({ ...x, started_at: x.started_at.toISOString(), ended_at: iso(x.ended_at) }));
}

/** A telecaller's own reporting manager: name and mobile only. */
export async function getMyManager(): Promise<{ id: string; full_name: string; mobile: string; since: string } | null> {
  const v = await viewer();
  if (!v || !v.me.is_active) return null;
  const r = await one<{ id: string; full_name: string; mobile: string; since: Date }>(
    v.db,
    `select p.id, p.full_name, p.mobile, a.started_at as since
       from manager_assignments a join profiles p on p.id = a.manager_id
      where a.telecaller_id = $1 and a.ended_at is null`,
    [v.me.id],
  );
  return r ? { ...r, since: r.since.toISOString() } : null;
}

export async function countEmployees() {
  const v = await viewer();
  const empty = { total: 0, active: 0, inactive: 0, admin: 0, sales_manager: 0, telecaller: 0 };
  if (!v || !isAdmin(v)) return empty;
  const r = await one<typeof empty>(
    v.db,
    `select count(*)::int as total,
            count(*) filter (where is_active)::int as active,
            count(*) filter (where not is_active)::int as inactive,
            count(*) filter (where is_active and role = 'admin')::int as admin,
            count(*) filter (where is_active and role = 'sales_manager')::int as sales_manager,
            count(*) filter (where is_active and role = 'telecaller')::int as telecaller
       from profiles`,
  );
  return r ?? empty;
}
