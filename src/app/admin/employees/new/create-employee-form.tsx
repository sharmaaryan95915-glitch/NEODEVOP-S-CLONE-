"use client";

import { useActionState, useState } from "react";
import { createEmployee } from "@/app/actions/employees";
import { initialActionState } from "@/lib/action-state";
import { ROLES, ROLE_LABEL, type Role } from "@/lib/roles";
import type { Option } from "@/lib/data/types";
import { Field, Input, Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";
import { PasswordInput } from "@/components/employees/password-input";

export function CreateEmployeeForm({ managers, teams, defaultRole = "telecaller" }: { managers: Option[]; teams: Option[]; defaultRole?: Role }) {
  const [state, action] = useActionState(createEmployee, initialActionState);
  const [role, setRole] = useState<Role>(defaultRole);
  const e = state.fieldErrors ?? {};

  return (
    <form action={action} className="space-y-5" noValidate>
      <FormMessage state={state} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Full name" name="full_name" error={e.full_name} required>
          <Input name="full_name" autoComplete="off" required error={e.full_name} />
        </Field>
        <Field label="Mobile number" name="mobile" error={e.mobile} hint="10 digits. This is their login ID." required>
          <Input name="mobile" type="tel" inputMode="numeric" maxLength={16} placeholder="10-digit mobile number" className="tabular" required error={e.mobile} />
        </Field>
      </div>

      <Field label="Role" name="role" error={e.role} required>
        <Select name="role" value={role} onChange={(ev) => setRole(ev.target.value as Role)} error={e.role}>
          {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
        </Select>
      </Field>

      {role === "telecaller" ? (
        <div className="grid gap-5 rounded-xl bg-mist p-4 sm:grid-cols-2">
          <Field label="Team" name="team_id" error={e.team_id} hint="They will report to the team's manager.">
            <Select name="team_id" defaultValue="" error={e.team_id}>
              <option value="">No team yet</option>
              {teams.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </Select>
          </Field>
          <Field label="Reporting manager" name="manager_id" error={e.manager_id} hint="Leave as team manager unless they report elsewhere.">
            <Select name="manager_id" defaultValue="" error={e.manager_id}>
              <option value="">Team manager / none</option>
              {managers.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
            </Select>
          </Field>
        </div>
      ) : role === "sales_manager" ? (
        <p className="rounded-xl bg-pay-50 px-4 py-3 text-sm text-pay-dark">
          After creating the account, make them the manager of a team from Team Management.
        </p>
      ) : (
        <p className="rounded-xl bg-warn-50 px-4 py-3 text-sm text-warn">
          Admins can manage every employee, team and setting. Give this role only to people who need it.
        </p>
      )}

      <Field label="Temporary password" name="password" error={e.password} hint="At least 8 characters with a letter and a number." required>
        <PasswordInput name="password" error={e.password} />
      </Field>

      <div className="flex justify-end border-t border-line pt-5">
        <SubmitButton pendingText="Creating account…">Create employee</SubmitButton>
      </div>
    </form>
  );
}
