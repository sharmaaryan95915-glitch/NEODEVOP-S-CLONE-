import { Badge, type BadgeTone } from "@/components/ui/badge";
import { STATUS_LABEL, type CustomerStatus } from "@/lib/customers";

export const STATUS_TONE: Record<CustomerStatus, BadgeTone> = {
  new: "grey",
  in_conversation: "blue",
  follow_up: "cyan",
  hot_deal: "amber",
  converted: "green",
  not_interested: "red",
};

export function CustomerStatusBadge({ status }: { status: CustomerStatus }) {
  return <Badge tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Badge>;
}

/** "Today", "Overdue by 3 days" or a date, relative to today in India. */
export function FollowUpLabel({ date }: { date: string | null }) {
  if (!date) return null;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const days = Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);
  const pretty = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(date));
  if (days < 0) return <span className="font-medium text-danger">Overdue · {pretty}</span>;
  if (days === 0) return <span className="font-medium text-warn">Follow up today</span>;
  if (days === 1) return <span className="text-ink">Follow up tomorrow</span>;
  return <span className="text-slate">Follow up {pretty}</span>;
}
