import "server-only";
import { createClient } from "@/lib/supabase/server";
import { isRole, type Role } from "@/lib/roles";
import type { EmployeeRow, ManagerHistory, MembershipHistory, Option } from "./types";

const EMPLOYEE_COLUMNS =
  "id, full_name, mobile, role, is_active, last_login_at, created_at, updated_at, team_id, team_name, manager_id, manager_name";

export type EmployeeFilters = {
  q?: string;
  role?: string;
  status?: string;
  team?: string;
};

/** Employees visible to the caller (RLS decides which), filtered and sorted. */
export async function listEmployees(filters: EmployeeFilters = {}): Promise<EmployeeRow[]> {
  const supabase = await createClient();
  let query = supabase.from("employee_directory").select(EMPLOYEE_COLUMNS).order("full_name");

  const q = filters.q?.trim().replace(/[%_,()*\\]/g, " ").trim();
  if (q) {
    const digits = q.replace(/\D/g, "");
    query = digits.length >= 3
      ? query.or(`full_name.ilike.%${q}%,mobile.ilike.%${digits}%`)
      : query.ilike("full_name", `%${q}%`);
  }
  if (filters.role && isRole(filters.role)) query = query.eq("role", filters.role);
  if (filters.status === "active") query = query.eq("is_active", true);
  if (filters.status === "inactive") query = query.eq("is_active", false);
  if (filters.team === "none") query = query.is("team_id", null);
  else if (filters.team) query = query.eq("team_id", filters.team);

  const { data, error } = await query.limit(500);
  if (error) throw new Error(`Could not load employees: ${error.message}`);
  return (data ?? []) as EmployeeRow[];
}

export async function getEmployee(id: string): Promise<EmployeeRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("employee_directory").select(EMPLOYEE_COLUMNS).eq("id", id).maybeSingle();
  return (data as EmployeeRow | null) ?? null;
}

export async function listActiveByRole(role: Role): Promise<Option[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, mobile")
    .eq("role", role)
    .eq("is_active", true)
    .order("full_name");
  return (data ?? []).map((p) => ({ id: p.id, label: p.full_name }));
}

export async function getMembershipHistory(profileId: string): Promise<MembershipHistory[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("team_memberships")
    .select("id, team_id, started_at, ended_at, teams(name)")
    .eq("profile_id", profileId)
    .order("started_at", { ascending: false });
  return (data ?? []).map((r) => ({
    id: r.id,
    team_id: r.team_id,
    team_name: (r.teams as unknown as { name: string } | null)?.name ?? "Unknown team",
    started_at: r.started_at,
    ended_at: r.ended_at,
  }));
}

export async function getManagerHistory(telecallerId: string): Promise<ManagerHistory[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("manager_assignments")
    .select("id, manager_id, started_at, ended_at, manager:profiles!manager_assignments_manager_id_fkey(full_name)")
    .eq("telecaller_id", telecallerId)
    .order("started_at", { ascending: false });
  return (data ?? []).map((r) => ({
    id: r.id,
    manager_id: r.manager_id,
    manager_name: (r.manager as unknown as { full_name: string } | null)?.full_name ?? "Former manager",
    started_at: r.started_at,
    ended_at: r.ended_at,
  }));
}

export async function getMyManager() {
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_my_manager");
  const row = (data as { id: string; full_name: string; mobile: string; since: string }[] | null)?.[0];
  return row ?? null;
}

export async function countEmployees() {
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("role, is_active");
  const rows = data ?? [];
  return {
    total: rows.length,
    active: rows.filter((r) => r.is_active).length,
    inactive: rows.filter((r) => !r.is_active).length,
    admin: rows.filter((r) => r.role === "admin" && r.is_active).length,
    sales_manager: rows.filter((r) => r.role === "sales_manager" && r.is_active).length,
    telecaller: rows.filter((r) => r.role === "telecaller" && r.is_active).length,
  };
}
