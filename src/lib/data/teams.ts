import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { EmployeeRow, Option, TeamRow } from "./types";

const TEAM_COLUMNS = "id, name, description, is_active, manager_id, manager_name, member_count, created_at, updated_at";

export async function listTeams(opts: { q?: string; activeOnly?: boolean } = {}): Promise<TeamRow[]> {
  const supabase = await createClient();
  let query = supabase.from("team_overview").select(TEAM_COLUMNS).order("name");
  const q = opts.q?.trim().replace(/[%_,()*\\]/g, " ").trim();
  if (q) query = query.ilike("name", `%${q}%`);
  if (opts.activeOnly) query = query.eq("is_active", true);
  const { data, error } = await query;
  if (error) throw new Error(`Could not load teams: ${error.message}`);
  return (data ?? []) as TeamRow[];
}

export async function getTeam(id: string): Promise<TeamRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("team_overview").select(TEAM_COLUMNS).eq("id", id).maybeSingle();
  return (data as TeamRow | null) ?? null;
}

export async function listTeamMembers(teamId: string): Promise<EmployeeRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("employee_directory")
    .select("id, full_name, mobile, role, is_active, last_login_at, created_at, updated_at, team_id, team_name, manager_id, manager_name")
    .eq("team_id", teamId)
    .order("full_name");
  return (data ?? []) as EmployeeRow[];
}

export type PastMember = { id: string; profile_id: string; full_name: string; started_at: string; ended_at: string };

export async function listPastMembers(teamId: string): Promise<PastMember[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("team_memberships")
    .select("id, profile_id, started_at, ended_at, profiles!team_memberships_profile_id_fkey(full_name)")
    .eq("team_id", teamId)
    .not("ended_at", "is", null)
    .order("ended_at", { ascending: false })
    .limit(50);
  return (data ?? []).map((r) => ({
    id: r.id,
    profile_id: r.profile_id,
    full_name: (r.profiles as unknown as { full_name: string } | null)?.full_name ?? "Former employee",
    started_at: r.started_at,
    ended_at: r.ended_at as string,
  }));
}

export async function teamOptions(): Promise<Option[]> {
  const teams = await listTeams({ activeOnly: true });
  return teams.map((t) => ({
    id: t.id,
    label: t.manager_name ? `${t.name} (${t.manager_name})` : t.name,
  }));
}
