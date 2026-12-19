"use client";

import { useActionState, useRef } from "react";
import { Loader2 } from "lucide-react";
import { setReportingManager } from "@/app/actions/employees";
import { initialActionState } from "@/lib/action-state";
import type { Option } from "@/lib/data/types";
import { Select } from "@/components/ui/field";

/** Saves as soon as a manager is picked. */
export function InlineManagerSelect({ telecallerId, managerId, managers }: { telecallerId: string; managerId: string | null; managers: Option[] }) {
  const [state, action, pending] = useActionState(setReportingManager, initialActionState);
  const formRef = useRef<HTMLFormElement>(null);
  return (
    <form ref={formRef} action={action}>
      <input type="hidden" name="telecaller_id" value={telecallerId} />
      <div className="flex items-center gap-2">
        <Select
          name="manager_id"
          defaultValue={managerId ?? ""}
          aria-label="Reporting manager"
          onChange={() => formRef.current?.requestSubmit()}
          disabled={pending}
          className={managerId ? "" : "border-warn/50"}
        >
          <option value="">No reporting manager</option>
          {managers.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
        </Select>
        <span className="w-5" aria-live="polite">
          {pending && <Loader2 className="size-4 animate-spin text-slate" aria-label="Saving" />}
        </span>
      </div>
      {!pending && state.message && (
        <p className={state.ok ? "mt-1 text-xs text-ok" : "mt-1 text-xs text-danger"} role="status">{state.message}</p>
      )}
    </form>
  );
}
