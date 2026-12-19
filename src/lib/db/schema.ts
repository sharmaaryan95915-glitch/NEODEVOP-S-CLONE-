import type { Role } from "@/lib/roles";

// Row shapes of the ldp_crm tables (see db/schema.sql). Ids are UUID strings.

export type ProfileRow = {
  id: string;
  full_name: string;
  mobile: string;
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

export type TeamDbRow = {
  id: string;
  name: string;
  description: string | null;
  manager_id: string | null;
  is_active: boolean;
  created_by: string | null;
  created_at: Date;
  updated_at: Date;
};

/** Columns that are safe to read for display: never the password hash or lockout state. */
export const PUBLIC_PROFILE_COLUMNS =
  "p.id, p.full_name, p.mobile, p.role, p.is_active, p.last_login_at, p.created_at, p.updated_at";
