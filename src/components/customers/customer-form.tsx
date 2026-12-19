"use client";

import { createCustomer, updateCustomer } from "@/app/actions/customers";
import { useKeptForm } from "@/components/ui/use-kept-form";
import type { Option } from "@/lib/data/types";
import type { CustomerRow } from "@/lib/data/customers";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";
import { StageFields } from "./stage-fields";

/**
 * Without `customer`: the "Add customer" form (details + first status).
 * With `customer`: edits the basic details only; progress is logged with UpdateForm.
 */
export function CustomerForm({ customer, owners, selfLabel }: { customer?: CustomerRow; owners: Option[]; selfLabel?: string }) {
  const { state, onSubmit, pending } = useKeptForm(customer ? updateCustomer : createCustomer);
  const e = state.fieldErrors ?? {};

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      {customer && <input type="hidden" name="id" value={customer.id} />}
      <FormMessage state={state} />

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Customer name" name="full_name" error={e.full_name} required>
          <Input name="full_name" defaultValue={customer?.full_name} autoComplete="off" required error={e.full_name} />
        </Field>
        <Field label="Mobile number" name="mobile" error={e.mobile} required>
          <Input name="mobile" type="tel" inputMode="numeric" maxLength={16} defaultValue={customer?.mobile} placeholder="10-digit mobile number" className="tabular" required error={e.mobile} />
        </Field>
      </div>

      <Field label="District" name="district" error={e.district}>
        <Input name="district" defaultValue={customer?.district ?? ""} maxLength={80} autoComplete="off" error={e.district} />
      </Field>
      <Field label="Address" name="address" error={e.address}>
        <Textarea name="address" defaultValue={customer?.address ?? ""} maxLength={500} className="min-h-20" error={e.address} />
      </Field>

      {owners.length > 0 && (
        <Field label="Assigned to" name="owner_id" error={e.owner_id} hint="The person responsible for calling this customer.">
          <Select name="owner_id" defaultValue={customer?.owner_id ?? ""} error={e.owner_id}>
            {!customer && <option value="">{selfLabel ?? "Me"}</option>}
            {customer && !owners.some((o) => o.id === customer.owner_id) && <option value={customer.owner_id}>{customer.owner_name}</option>}
            {owners.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </Select>
        </Field>
      )}

      {!customer && (
        <div className="space-y-5 rounded-xl bg-mist p-4">
          <StageFields errors={e} noteLabel="First conversation" />
        </div>
      )}

      <div className="flex justify-end border-t border-line pt-5">
        <SubmitButton pendingText="Saving…" pending={pending}>{customer ? "Save details" : "Save customer"}</SubmitButton>
      </div>
    </form>
  );
}
