import type { Metadata } from "next";
import { Settings } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { PlannedModule } from "@/components/layout/planned-module";

export const metadata: Metadata = { title: "System settings" };

export default async function Page() {
  await requireRole("admin");
  return <PlannedModule title="System settings" icon={Settings} purpose="Organisation-wide preferences for the CRM." />;
}
