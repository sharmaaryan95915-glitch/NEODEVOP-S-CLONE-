import type { ReactNode } from "react";
import type { Role } from "@/lib/roles";
import { ROLE_LABEL } from "@/lib/roles";
import { cn } from "./cn";

type Tone = "blue" | "cyan" | "ink" | "green" | "grey" | "red" | "amber";
const tones: Record<Tone, string> = {
  blue: "bg-pay-50 text-pay-dark",
  cyan: "bg-serve-50 text-[#0b7894]",
  ink: "bg-ink text-white",
  green: "bg-ok-50 text-ok",
  grey: "bg-mist text-slate",
  red: "bg-danger-50 text-danger",
  amber: "bg-warn-50 text-warn",
};

export type BadgeTone = Tone;

export function Badge({ tone = "grey", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium", tones[tone], className)}>
      {children}
    </span>
  );
}

const ROLE_TONE: Record<Role, Tone> = { admin: "ink", sales_manager: "blue", telecaller: "cyan" };

export function RoleBadge({ role }: { role: Role }) {
  return <Badge tone={ROLE_TONE[role]}>{ROLE_LABEL[role]}</Badge>;
}

export function StatusBadge({ active }: { active: boolean }) {
  return (
    <Badge tone={active ? "green" : "red"}>
      <span className={cn("size-1.5 rounded-full", active ? "bg-ok" : "bg-danger")} aria-hidden />
      {active ? "Active" : "Inactive"}
    </Badge>
  );
}
