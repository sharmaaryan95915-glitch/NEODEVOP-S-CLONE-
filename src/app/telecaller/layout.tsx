import { AppShell } from "@/components/layout/app-shell";
import { requireRole } from "@/lib/auth/session";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const profile = await requireRole("telecaller");
  return (
    <AppShell role={profile.role} name={profile.full_name}>
      {children}
    </AppShell>
  );
}
