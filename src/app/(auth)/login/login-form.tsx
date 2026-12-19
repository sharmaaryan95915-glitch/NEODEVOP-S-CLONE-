"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { login } from "@/app/actions/auth";
import { initialActionState } from "@/lib/action-state";
import { Field, Input } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";

export function LoginForm({ notice }: { notice?: string }) {
  const [state, action] = useActionState(login, initialActionState);
  const [show, setShow] = useState(false);
  const message = state.message ? state : notice ? { ok: false, message: notice } : state;

  return (
    <form action={action} className="space-y-5" noValidate>
      <FormMessage state={message} />
      <Field label="Mobile number" name="mobile" error={state.fieldErrors?.mobile}>
        <div className="relative">
          <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-[15px] text-slate">+91</span>
          <Input
            name="mobile"
            type="tel"
            inputMode="numeric"
            autoComplete="username"
            placeholder="10-digit mobile number"
            maxLength={16}
            required
            className="tabular pl-12"
            error={state.fieldErrors?.mobile}
          />
        </div>
      </Field>
      <Field label="Password" name="password" error={state.fieldErrors?.password}>
        <div className="relative">
          <Input
            name="password"
            type={show ? "text" : "password"}
            autoComplete="current-password"
            required
            className="pr-12"
            error={state.fieldErrors?.password}
          />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            className="absolute inset-y-0 right-1 my-1 grid w-10 place-items-center rounded-lg text-slate hover:bg-mist"
            aria-label={show ? "Hide password" : "Show password"}
          >
            {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
          </button>
        </div>
      </Field>
      <SubmitButton className="w-full" pendingText="Signing in…">Sign in</SubmitButton>
      <p className="text-center text-sm">
        <Link href="/forgot-password" className="font-medium text-pay hover:underline">
          Forgot your password?
        </Link>
      </p>
    </form>
  );
}
