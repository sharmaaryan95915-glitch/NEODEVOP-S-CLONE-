import { CheckCircle2, AlertCircle } from "lucide-react";
import type { ActionState } from "@/lib/action-state";
import { cn } from "./cn";

export function FormMessage({ state, className }: { state: ActionState; className?: string }) {
  if (!state.message) return null;
  const Icon = state.ok ? CheckCircle2 : AlertCircle;
  return (
    <p
      role={state.ok ? "status" : "alert"}
      className={cn(
        "flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-sm",
        state.ok ? "bg-ok-50 text-ok" : "bg-danger-50 text-danger",
        className,
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{state.message}</span>
    </p>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "success"; children: React.ReactNode }) {
  return (
    <p className={cn("rounded-xl px-3.5 py-2.5 text-sm", tone === "success" ? "bg-ok-50 text-ok" : "bg-pay-50 text-pay-dark")}>
      {children}
    </p>
  );
}
