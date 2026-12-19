import type { Metadata } from "next";
import { CalendarClock } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { PlannedModule } from "@/components/layout/planned-module";

export const metadata: Metadata = { title: "Meeting sessions" };

export default async function Page() {
  await requireRole("admin");
  return <PlannedModule title="Meeting sessions" icon={CalendarClock} purpose="Configure the meeting slots Telecallers can book with prospective LDP partners." />;
}
