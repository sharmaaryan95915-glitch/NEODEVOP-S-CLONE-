import "server-only";
import { createClient } from "@supabase/supabase-js";
import { publicEnv, serverEnv } from "@/lib/env";

/**
 * Privileged client using the Supabase secret (service role) key. It bypasses
 * Row Level Security, so it is used ONLY for Supabase Auth administration
 * (creating login accounts, setting passwords, blocking sign-in) and only
 * after the caller has been verified as an active Admin.
 */
export function createAdminClient() {
  return createClient(publicEnv.supabaseUrl(), serverEnv.supabaseServiceKey(), {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
