import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth/session";
import { ROLE_HOME } from "@/lib/roles";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ reason?: string }> }) {
  const profile = await getCurrentProfile();
  if (profile?.is_active) redirect(ROLE_HOME[profile.role]);
  const { reason } = await searchParams;

  return (
    <>
      <h1 className="hidden text-[28px] font-semibold lg:block">Sign in</h1>
      <p className="mb-8 mt-1 hidden text-slate lg:block">Use the mobile number registered by your Admin.</p>
      <LoginForm notice={reason === "inactive" || (profile && !profile.is_active) ? "This account is deactivated. Contact your Admin." : undefined} />
    </>
  );
}
