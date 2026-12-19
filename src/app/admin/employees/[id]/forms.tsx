"use client";

import { useActionState, useState } from "react";
import { KeyRound, Power } from "lucide-react";
import { resetEmployeePassword, setEmployeeActive, setReportingManager, updateEmployee } from "@/app/actions/employees";
import { moveEmployeeToTeam } from "@/app/actions/teams";
import { initialActionState, type ActionState } from "@/lib/action-state";
import { ROLES, ROLE_LABEL, type Role } from "@/lib/roles";
import type { Option } from "@/lib/data/types";
import { Field, Input, Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { PasswordInput } from "@/components/employees/password-input";

type Employee = { id: string; full_name: string; mobile: string; role: Role; is_active: boolean };

export function EditEmployeeForm({ employee, isSelf }: { employee: Employee; isSelf: boolean }) {
  const [state, action] = useActionState(updateEmployee, initialActionState);
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="id" value={employee.id} />
      <FormMessage state={state} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Full name" name="full_name" error={e.full_name} required>
          <Input name="full_name" defaultValue={employee.full_name} required error={e.full_name} />
        </Field>
        <Field label="Mobile number" name="mobile" error={e.mobile} hint="Changing it changes their login ID." required>
          <Input name="mobile" type="tel" inputMode="numeric" maxLength={14} defaultValue={employee.mobile} className="tabular" required error={e.mobile} />
        </Field>
      </div>
      <Field
        label="Role"
        name="role"
        error={e.role}
        hint={isSelf ? "You cannot change your own role." : "Changing a Telecaller's role removes them from their team and reporting line."}
      >
        {isSelf && <input type="hidden" name="role" value={employee.role} />}
        <Select name={isSelf ? "role_display" : "role"} defaultValue={employee.role} disabled={isSelf} error={e.role}>
          {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
        </Select>
      </Field>
      <div className="flex justify-end">
        <SubmitButton pendingText="Saving…">Save changes</SubmitButton>
      </div>
    </form>
  );
}

export function TeamPlacementForm({ profileId, teamId, teams }: { profileId: string; teamId: string | null; teams: Option[] }) {
  const [state, action] = useActionState(moveEmployeeToTeam, initialActionState);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="profile_id" value={profileId} />
      <Field label="Team" name="team_id" hint="Moving teams also moves their reporting line to the new team's manager. History is kept.">
        <div className="flex gap-2">
          <Select name="team_id" defaultValue={teamId ?? ""} key={teamId ?? "none"}>
            <option value="">No team</option>
            {teams.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </Select>
          <SubmitButton variant="secondary" pendingText="Saving…">Save</SubmitButton>
        </div>
      </Field>
      <FormMessage state={state} />
    </form>
  );
}

export function ManagerForm({ telecallerId, managerId, managers }: { telecallerId: string; managerId: string | null; managers: Option[] }) {
  const [state, action] = useActionState(setReportingManager, initialActionState);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="telecaller_id" value={telecallerId} />
      <Field label="Reporting manager" name="manager_id" error={state.fieldErrors?.manager_id}>
        <div className="flex gap-2">
          <Select name="manager_id" defaultValue={managerId ?? ""} key={managerId ?? "none"}>
            <option value="">No reporting manager</option>
            {managers.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
          </Select>
          <SubmitButton variant="secondary" pendingText="Saving…">Save</SubmitButton>
        </div>
      </Field>
      <FormMessage state={state} />
    </form>
  );
}

export function StatusControl({ employee, isSelf }: { employee: Employee; isSelf: boolean }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState(async (prev: ActionState, fd: FormData) => {
    const result = await setEmployeeActive(prev, fd);
    if (result.ok) setOpen(false);
    return result;
  }, initialActionState);
  const deactivating = employee.is_active;

  return (
    <div className="space-y-3">
      <FormMessage state={open ? initialActionState : state} />
      <Button variant={deactivating ? "danger" : "success"} onClick={() => setOpen(true)} disabled={isSelf} className="w-full sm:w-auto">
        <Power className="size-4" aria-hidden />
        {deactivating ? "Deactivate account" : "Activate account"}
      </Button>
      {isSelf && <p className="text-sm text-slate">You cannot deactivate your own account.</p>}
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={deactivating ? `Deactivate ${employee.full_name}?` : `Activate ${employee.full_name}?`}
        description={deactivating
          ? "They will be signed out of the CRM and cannot sign in until an Admin activates them again. Their history is kept."
          : "They will be able to sign in again with their existing password."}
      >
        <form action={action} className="space-y-4">
          <input type="hidden" name="id" value={employee.id} />
          <input type="hidden" name="active" value={deactivating ? "false" : "true"} />
          <FormMessage state={state} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <SubmitButton variant={deactivating ? "danger" : "primary"} pendingText="Saving…">
              {deactivating ? "Deactivate" : "Activate"}
            </SubmitButton>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

export function ResetPasswordControl({ employee }: { employee: Employee }) {
  const [open, setOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [state, action] = useActionState(async (prev: ActionState, fd: FormData) => {
    const result = await resetEmployeePassword(prev, fd);
    if (result.ok) setOpen(false);
    return result;
  }, initialActionState);
  const e = state.fieldErrors ?? {};

  return (
    <div className="space-y-3">
      {!open && <FormMessage state={state} />}
      <Button variant="secondary" onClick={() => { setFormKey((k) => k + 1); setOpen(true); }} className="w-full sm:w-auto">
        <KeyRound className="size-4" aria-hidden />
        Reset password
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Set a new password" description={`For ${employee.full_name}. Their current password stops working immediately.`}>
        <form key={formKey} action={action} className="space-y-4" noValidate>
          <input type="hidden" name="id" value={employee.id} />
          {!state.ok && <FormMessage state={state} />}
          <Field label="New password" name="password" error={e.password} hint="At least 8 characters with a letter and a number.">
            <PasswordInput name="password" error={e.password} />
          </Field>
          <Field label="Confirm password" name="confirm" error={e.confirm}>
            <Input name="confirm" type="password" autoComplete="new-password" className="font-mono" error={e.confirm} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <SubmitButton pendingText="Saving…">Set password</SubmitButton>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
