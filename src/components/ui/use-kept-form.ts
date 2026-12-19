"use client";

import { startTransition, useActionState, type FormEvent } from "react";
import { initialActionState, type ActionState } from "@/lib/action-state";

/**
 * Like useActionState, but submits through onSubmit so React does not clear the form afterwards.
 * Use it where losing typed text on a validation error would hurt (call notes, addresses).
 */
export function useKeptForm(action: (prev: ActionState, data: FormData) => Promise<ActionState>) {
  const [state, run, pending] = useActionState(action, initialActionState);
  const onSubmit = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const data = new FormData(ev.currentTarget);
    startTransition(() => run(data));
  };
  return { state, onSubmit, pending };
}
