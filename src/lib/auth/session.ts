import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ROLE_HOME, type Role } from "@/lib/roles";

export type CurrentProfile = {
  id: string;
  full_name: string;
  mobile: string;
  role: Role;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
};

/**
 * The signed-in employee, verified against Supabase Auth and read through
 * RLS. Cached for the duration of one request.
 */
export const getCurrentProfile = cache(async (): Promise<CurrentProfile | null> => {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return null;

  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, mobile, role, is_active, last_login_at, created_at")
    .eq("id", userId)
    .maybeSingle();

  return (data as CurrentProfile | null) ?? null;
});

/** Any active employee. Signed-out or deactivated users go to the login page. */
export async function requireProfile(): Promise<CurrentProfile> {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (!profile.is_active) redirect("/login?reason=inactive");
  return profile;
}

/** An active employee with one of the given roles; others go to their own home. */
export async function requireRole(...roles: Role[]): Promise<CurrentProfile> {
  const profile = await requireProfile();
  if (!roles.includes(profile.role)) redirect(ROLE_HOME[profile.role]);
  return profile;
}
