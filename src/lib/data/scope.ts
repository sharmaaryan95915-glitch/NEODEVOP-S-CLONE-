import "server-only";
import type { Pool } from "pg";
import { getDb, rows } from "@/lib/db/client";
import { getCurrentProfile, type CurrentProfile } from "@/lib/auth/session";

/*
 * Visibility rules. Every read in src/lib/data goes through these:
 *   Admin          every employee and team
 *   Sales Manager  themself, Telecallers who report to them or sit in a team they lead,
 *                  and the teams they lead
 *   Telecaller     themself and their own team
 * Deactivated users see nothing but their own profile.
 */

export type Viewer = { me: CurrentProfile; db: Pool };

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
  const r = await rows<{ id: string }>(
    db,
    `select $1::uuid as id
     union select telecaller_id from manager_assignments where manager_id = $1 and ended_at is null
     union select m.profile_id from team_memberships m join teams t on t.id = m.team_id
            where t.manager_id = $1 and m.ended_at is null`,
    [me.id],
  );
  return r.map((x) => x.id);
}

/** Team ids the viewer may see, or "all". */
export async function visibleTeamIds({ me, db }: Viewer): Promise<"all" | string[]> {
  if (!me.is_active) return [];
  if (me.role === "admin") return "all";
  const r =
    me.role === "sales_manager"
      ? await rows<{ id: string }>(db, "select id from teams where manager_id = $1", [me.id])
      : await rows<{ id: string }>(db, "select team_id as id from team_memberships where profile_id = $1 and ended_at is null", [me.id]);
  return r.map((x) => x.id);
}

/** For a "$n::uuid[]" parameter: null means no restriction. */
export const idsParam = (ids: "all" | string[]) => (ids === "all" ? null : ids);

export function isAdmin(v: Viewer | null): boolean {
  return Boolean(v && v.me.is_active && v.me.role === "admin");
}

/** Escapes % _ and \ for use inside an ILIKE pattern. */
export const likeEscape = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);
export const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);
export const isUuid = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
