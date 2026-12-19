"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth/session";
import * as customers from "@/lib/services/customers";
import { toActionError } from "@/lib/errors";
import type { ActionState } from "@/lib/action-state";
import { createCustomerSchema, customerUpdateSchema, fieldErrors, updateCustomerSchema } from "@/lib/validation";

function str(formData: FormData, key: string) {
  return String(formData.get(key) ?? "");
}

const stage = (formData: FormData) => ({
  status: str(formData, "status"),
  rating: str(formData, "rating"),
  next_follow_up: str(formData, "next_follow_up"),
  note: str(formData, "note"),
});

function refresh() {
  for (const p of ["/customers", "/admin", "/manager", "/telecaller"]) revalidatePath(p, "layout");
}

export async function createCustomer(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const me = await requireProfile();
  const parsed = createCustomerSchema.safeParse({
    full_name: str(formData, "full_name"),
    mobile: str(formData, "mobile"),
    district: str(formData, "district"),
    address: str(formData, "address"),
    owner_id: str(formData, "owner_id"),
    ...stage(formData),
  });
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };

  let id: string;
  try {
    id = await customers.createCustomer(me, parsed.data);
  } catch (e) {
    return toActionError(e, "Could not save the customer. Try again.");
  }
  refresh();
  redirect(`/customers/${id}?created=1`);
}

export async function updateCustomer(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const me = await requireProfile();
  const parsed = updateCustomerSchema.safeParse({
    id: str(formData, "id"),
    full_name: str(formData, "full_name"),
    mobile: str(formData, "mobile"),
    district: str(formData, "district"),
    address: str(formData, "address"),
    owner_id: str(formData, "owner_id"),
  });
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };
  try {
    await customers.updateCustomerDetails(me, parsed.data);
  } catch (e) {
    return toActionError(e, "Could not save the changes.");
  }
  refresh();
  return { ok: true, message: "Customer details saved." };
}

export async function addCustomerUpdate(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const me = await requireProfile();
  const parsed = customerUpdateSchema.safeParse({ customer_id: str(formData, "customer_id"), ...stage(formData) });
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };
  try {
    await customers.addCustomerUpdate(me, parsed.data);
  } catch (e) {
    return toActionError(e, "Could not save the update.");
  }
  refresh();
  return { ok: true, message: "Update saved." };
}
