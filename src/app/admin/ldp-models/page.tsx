import type { Metadata } from "next";
import { Layers } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { PlannedModule } from "@/components/layout/planned-module";

export const metadata: Metadata = { title: "LDP models" };

export default async function Page() {
  await requireRole("admin");
  return <PlannedModule title="LDP models" icon={Layers} purpose="Define the LDP partnership models and their terms offered to partners." />;
}
