import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth/session";
import { ROLE_HOME } from "@/lib/roles";

export default async function Home() {
  const profile = await getCurrentProfile();
  if (!profile || !profile.is_active) redirect("/login");
  redirect(ROLE_HOME[profile.role]);
}
