"use client";

import { useState } from "react";
import { CUSTOMER_STATUSES, STATUS_HINT, STATUS_LABEL, type CustomerStatus } from "@/lib/customers";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { StarInput } from "./star-input";

const todayInIndia = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

/** Status, stars, follow-up date and note: shared by "Add customer" and "Log an update". */
export function StageFields({
  errors, defaultStatus = "new", defaultRating = null, noteLabel = "Note",
}: {
  errors: Record<string, string>;
  defaultStatus?: CustomerStatus;
  defaultRating?: number | null;
  noteLabel?: string;
}) {
  const [status, setStatus] = useState<CustomerStatus>(defaultStatus);
  const closed = status === "converted" || status === "not_interested";

  return (
    <>
      <Field label="Status" name="status" error={errors.status} hint={STATUS_HINT[status]} required>
        <Select name="status" value={status} onChange={(e) => setStatus(e.target.value as CustomerStatus)} error={errors.status}>
          {CUSTOMER_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
        </Select>
      </Field>

      <Field label="Rating" name="rating" error={errors.rating} hint="How likely is this deal? 5 stars is the hottest.">
        <StarInput defaultValue={defaultRating} />
      </Field>

      {!closed && (
        <Field
          label="Next follow-up"
          name="next_follow_up"
          error={errors.next_follow_up}
          hint={status === "follow_up" ? "Required for a follow-up." : "Optional. It shows on the dashboard on that day."}
          required={status === "follow_up"}
        >
          <Input name="next_follow_up" type="date" min={todayInIndia()} error={errors.next_follow_up} />
        </Field>
      )}

      <Field label={noteLabel} name="note" error={errors.note} hint="What was discussed, objections, what to say next time.">
        <Textarea name="note" maxLength={1000} error={errors.note} />
      </Field>
    </>
  );
}
