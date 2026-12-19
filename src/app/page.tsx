import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth/session";
import { ROLE_HOME } from "@/lib/roles";
import { isSupabaseConfigured } from "@/lib/env";

export default async function Home() {
  if (!isSupabaseConfigured()) redirect("/login");
  const profile = await getCurrentProfile();
  if (!profile || !profile.is_active) redirect("/login");
  redirect(ROLE_HOME[profile.role]);
}
