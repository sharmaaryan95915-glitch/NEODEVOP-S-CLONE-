import "server-only";
import type { Db, Filter } from "mongodb";
import { getDb } from "@/lib/db/client";
import { col, type ProfileDoc } from "@/lib/db/schema";
import { getCurrentProfile, type CurrentProfile } from "@/lib/auth/session";

/*
 * Visibility rules (replacing database row-level security):
 *   Admin          every employee and team
 *   Sales Manager  themself, Telecallers who report to them or sit in a team they lead,
 *                  and the teams they lead
 *   Telecaller     themself and their own team
 * Deactivated users see nothing but their own profile.
 */

export type Viewer = { me: CurrentProfile; db: Db };

export async function viewer(): Promise<Viewer | null> {
  const me = await getCurrentProfile();
  if (!me) return null;
  return { me, db: await getDb() };
}

/** Profile ids the viewer may see, or "all". */
export async function visibleProfileIds({ me, db }: Viewer): Promise<"all" | string[]> {
  if (!me.is_active) return [me.id];
  if (me.role === "admin") return "all";
  if (me.role === "telecaller") return [me.id];

  const ledTeams = await col.teams(db).find({ manager_id: me.id }, { projection: { _id: 1 } }).toArray();
  const [reports, members] = await Promise.all([
    col.assignments(db).find({ manager_id: me.id, active: true }, { projection: { telecaller_id: 1 } }).toArray(),
    col.memberships(db).find({ team_id: { $in: ledTeams.map((t) => t._id) }, active: true }, { projection: { profile_id: 1 } }).toArray(),
  ]);
  return [...new Set([me.id, ...reports.map((r) => r.telecaller_id), ...members.map((m) => m.profile_id)])];
}

/** Team ids the viewer may see, or "all". */
export async function visibleTeamIds({ me, db }: Viewer): Promise<"all" | string[]> {
  if (!me.is_active) return [];
  if (me.role === "admin") return "all";
  if (me.role === "sales_manager") {
    return (await col.teams(db).find({ manager_id: me.id }, { projection: { _id: 1 } }).toArray()).map((t) => t._id);
  }
  const m = await col.memberships(db).findOne({ profile_id: me.id, active: true });
  return m ? [m.team_id] : [];
}

export function restrictIds<T extends { _id: string }>(filter: Filter<T>, ids: "all" | string[]): Filter<T> {
  return ids === "all" ? filter : ({ $and: [filter, { _id: { $in: ids } }] } as Filter<T>);
}

export function isAdmin(v: Viewer | null): boolean {
  return Boolean(v && v.me.is_active && v.me.role === "admin");
}

export const PUBLIC_PROFILE = { password_hash: 0, failed_logins: 0, locked_until: 0 } as const;
export type SafeProfile = Omit<ProfileDoc, "password_hash" | "failed_logins" | "locked_until">;

export const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);
export const isUuid = (id: string) => /^[0-9a-f-]{36}$/i.test(id);
