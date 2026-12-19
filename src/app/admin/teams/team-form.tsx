"use client";

import { useActionState } from "react";
import { createTeam, updateTeam } from "@/app/actions/teams";
import { initialActionState } from "@/lib/action-state";
import type { Option, TeamRow } from "@/lib/data/types";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";

export function TeamForm({ team, managers }: { team?: TeamRow; managers: Option[] }) {
  const [state, action] = useActionState(team ? updateTeam : createTeam, initialActionState);
  const e = state.fieldErrors ?? {};
  // Keep a deactivated current manager selectable so the form still saves
  const managerOptions = team?.manager_id && !managers.some((m) => m.id === team.manager_id)
    ? [{ id: team.manager_id, label: `${team.manager_name ?? "Current manager"} (inactive)` }, ...managers]
    : managers;

  return (
    <form action={action} className="space-y-5" noValidate>
      {team && <input type="hidden" name="id" value={team.id} />}
      <FormMessage state={state} />
      <Field label="Team name" name="name" error={e.name} required>
        <Input name="name" defaultValue={team?.name} required maxLength={80} error={e.name} />
      </Field>
      <Field label="Description" name="description" error={e.description} hint="Region, partner segment or anything that helps identify the team.">
        <Textarea name="description" defaultValue={team?.description ?? ""} maxLength={500} error={e.description} />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label="Sales Manager"
          name="manager_id"
          error={e.manager_id}
          hint={team ? "Changing the manager moves every member's reporting line to the new manager." : "Telecallers added later will report to this manager."}
        >
          <Select name="manager_id" defaultValue={team?.manager_id ?? ""} error={e.manager_id}>
            <option value="">No manager yet</option>
            {managerOptions.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
          </Select>
        </Field>
        {team && (
          <Field label="Status" name="is_active" hint="A team must be empty before it can be deactivated.">
            <Select name="is_active" defaultValue={String(team.is_active)}>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </Select>
          </Field>
        )}
      </div>
      <div className="flex justify-end border-t border-line pt-5">
        <SubmitButton pendingText="Saving…">{team ? "Save team" : "Create team"}</SubmitButton>
      </div>
    </form>
  );
}
