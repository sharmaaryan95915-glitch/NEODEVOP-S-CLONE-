// Customer (lead) stages, shared by forms, lists and the database check constraint.

export const CUSTOMER_STATUSES = ["new", "in_conversation", "follow_up", "hot_deal", "converted", "not_interested"] as const;
export type CustomerStatus = (typeof CUSTOMER_STATUSES)[number];

export const STATUS_LABEL: Record<CustomerStatus, string> = {
  new: "New",
  in_conversation: "In conversation",
  follow_up: "Follow-up",
  hot_deal: "Hot deal",
  converted: "Converted",
  not_interested: "Not interested",
};

export const STATUS_HINT: Record<CustomerStatus, string> = {
  new: "Not contacted yet",
  in_conversation: "Talking, interest not clear yet",
  follow_up: "Call again on the follow-up date",
  hot_deal: "Very likely to sign",
  converted: "Became an LDP partner",
  not_interested: "Closed, not interested",
};

export function isCustomerStatus(v: unknown): v is CustomerStatus {
  return typeof v === "string" && (CUSTOMER_STATUSES as readonly string[]).includes(v);
}
