import type { Role } from "@/lib/roles";

export type EmployeeRow = {
  id: string;
  full_name: string;
  mobile: string;
  role: Role;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
  team_id: string | null;
  team_name: string | null;
  manager_id: string | null;
  manager_name: string | null;
};

export type TeamRow = {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  manager_id: string | null;
  manager_name: string | null;
  member_count: number;
  created_at: string;
  updated_at: string;
};

export type Option = { id: string; label: string };

export type MembershipHistory = {
  id: string;
  team_id: string;
  team_name: string;
  started_at: string;
  ended_at: string | null;
};

export type ManagerHistory = {
  id: string;
  manager_id: string;
  manager_name: string;
  started_at: string;
  ended_at: string | null;
};

export type AuditEntry = {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
  actor_name: string | null;
};
