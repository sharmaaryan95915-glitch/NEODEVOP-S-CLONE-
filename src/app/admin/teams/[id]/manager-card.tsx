"use client";

import { useActionState } from "react";
import Link from "next/link";
import { UserPlus } from "lucide-react";
import { assignTeamManager } from "@/app/actions/teams";
import { initialActionState } from "@/lib/action-state";
import type { Option } from "@/lib/data/types";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field, Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";
import { buttonClass } from "@/components/ui/button";

/** Admin picks the Sales Manager who leads this team; every member then reports to them. */
export function TeamManagerCard({ teamId, managerId, managerName, managers, disabled }: {
  teamId: string; managerId: string | null; managerName: string | null; managers: Option[]; disabled?: boolean;
}) {
  const [state, action] = useActionState(assignTeamManager, initialActionState);
  const options = managerId && !managers.some((m) => m.id === managerId)
    ? [{ id: managerId, label: `${managerName ?? "Current manager"} (inactive)` }, ...managers]
    : managers;

  return (
    <Card>
      <CardHeader
        title="Team manager"
        description={managerName ? `${managerName} leads this team.` : "No manager yet. Pick a Sales Manager to lead this team."}
        action={
          <Link href="/admin/employees/new?role=sales_manager" className={buttonClass("secondary", "sm")}>
            <UserPlus className="size-4" aria-hidden />New manager
          </Link>
        }
      />
      <CardBody className="py-5">
        {options.length === 0 ? (
          <p className="text-sm text-slate">
            There are no Sales Managers yet. Use <span className="font-medium text-ink">New manager</span> to create one, then come back and assign them here.
          </p>
        ) : (
          <form action={action} className="space-y-4" noValidate>
            <FormMessage state={state} />
            <input type="hidden" name="team_id" value={teamId} />
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-56 flex-1">
                <Field label="Sales Manager" name="manager_id">
                  <Select name="manager_id" defaultValue={managerId ?? ""} key={managerId ?? "none"} disabled={disabled}>
                    <option value="">No manager</option>
                    {options.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
                  </Select>
                </Field>
              </div>
              <SubmitButton pendingText="Saving…" disabled={disabled}>Assign manager</SubmitButton>
            </div>
          </form>
        )}
      </CardBody>
    </Card>
  );
}
