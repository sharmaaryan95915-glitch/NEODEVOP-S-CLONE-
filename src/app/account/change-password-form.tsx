"use client";

import { useActionState, useEffect, useRef } from "react";
import { changePassword } from "@/app/actions/auth";
import { initialActionState } from "@/lib/action-state";
import { Field, Input } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";

export function ChangePasswordForm() {
  const [state, action] = useActionState(changePassword, initialActionState);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) ref.current?.reset(); }, [state]);
  const e = state.fieldErrors ?? {};
  return (
    <form ref={ref} action={action} className="space-y-5" noValidate>
      <FormMessage state={state} />
      <Field label="Current password" name="current" error={e.current}>
        <Input name="current" type="password" autoComplete="current-password" error={e.current} />
      </Field>
      <Field label="New password" name="password" error={e.password} hint="At least 8 characters with a letter and a number.">
        <Input name="password" type="password" autoComplete="new-password" error={e.password} />
      </Field>
      <Field label="Confirm new password" name="confirm" error={e.confirm}>
        <Input name="confirm" type="password" autoComplete="new-password" error={e.confirm} />
      </Field>
      <div className="flex justify-end">
        <SubmitButton pendingText="Changing…">Change password</SubmitButton>
      </div>
    </form>
  );
}
