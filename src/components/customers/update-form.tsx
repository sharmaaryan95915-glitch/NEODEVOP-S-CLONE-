"use client";

import { useState } from "react";
import { addCustomerUpdate } from "@/app/actions/customers";
import type { ActionState } from "@/lib/action-state";
import { useKeptForm } from "@/components/ui/use-kept-form";
import type { CustomerStatus } from "@/lib/customers";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";
import { StageFields } from "./stage-fields";

/** Log a call: new status, stars, next follow-up and a note. Resets after each save. */
export function UpdateForm({ customerId, status, rating }: { customerId: string; status: CustomerStatus; rating: number | null }) {
  const [round, setRound] = useState(0);
  const { state, onSubmit, pending } = useKeptForm(async (prev: ActionState, data: FormData) => {
    const result = await addCustomerUpdate(prev, data);
    if (result.ok) setRound((r) => r + 1); // fresh, empty form for the next call
    return result;
  });
  const e = state.fieldErrors ?? {};

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <input type="hidden" name="customer_id" value={customerId} />
      <FormMessage state={state} />
      <div key={round} className="space-y-5">
        <StageFields errors={e} defaultStatus={status} defaultRating={rating} noteLabel="What happened on this call?" />
      </div>
      <div className="flex justify-end">
        <SubmitButton pendingText="Saving…" pending={pending}>Save update</SubmitButton>
      </div>
    </form>
  );
}
