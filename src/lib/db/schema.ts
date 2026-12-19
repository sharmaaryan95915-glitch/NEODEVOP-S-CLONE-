import type { Db } from "mongodb";
import type { Role } from "@/lib/roles";

// All ids are UUID strings, so URLs and forms never deal with ObjectIds.

export type ProfileDoc = {
  _id: string;
  full_name: string;
  mobile: string; // 10 digits, unique
  role: Role;
  is_active: boolean;
  password_hash: string; // scrypt; the plain password is never stored
  failed_logins: number;
  locked_until: Date | null;
  last_login_at: Date | null;
  created_by: string | null;
  created_at: Date;
  updated_at: Date;
};

export type TeamDoc = {
  _id: string;
  name: string;
  name_key: string; // lower-cased name, unique
  description: string | null;
  manager_id: string | null;
  is_active: boolean;
  created_by: string | null;
  created_at: Date;
  updated_at: Date;
};

/** History of team membership. active=true marks the current one. */
export type MembershipDoc = {
  _id: string;
  team_id: string;
  profile_id: string;
  active: boolean;
  started_at: Date;
  ended_at: Date | null;
  assigned_by: string | null;
  ended_by: string | null;
};

/** History of reporting lines. active=true marks the current one. */
export type AssignmentDoc = {
  _id: string;
  telecaller_id: string;
  manager_id: string;
  active: boolean;
  started_at: Date;
  ended_at: Date | null;
  assigned_by: string | null;
  ended_by: string | null;
};

export type AuditDoc = {
  _id: string;
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: Record<string, unknown>;
  created_at: Date;
};

export type SessionDoc = {
  _id: string; // sha256 of the cookie token; the token itself is never stored
  user_id: string;
  created_at: Date;
  expires_at: Date;
};

export const col = {
  profiles: (db: Db) => db.collection<ProfileDoc>("profiles"),
  teams: (db: Db) => db.collection<TeamDoc>("teams"),
  memberships: (db: Db) => db.collection<MembershipDoc>("team_memberships"),
  assignments: (db: Db) => db.collection<AssignmentDoc>("manager_assignments"),
  audit: (db: Db) => db.collection<AuditDoc>("audit_logs"),
  sessions: (db: Db) => db.collection<SessionDoc>("sessions"),
};
