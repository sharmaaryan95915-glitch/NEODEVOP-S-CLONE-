import Link from "next/link";
import { MapPin, Phone } from "lucide-react";
import type { CustomerRow } from "@/lib/data/customers";
import { formatMobile } from "@/lib/auth/identity";
import { Stars } from "./stars";
import { CustomerStatusBadge, FollowUpLabel } from "./customer-status";

/** Customer cards: one column on phones, a dense list on desktop. Call button dials directly. */
export function CustomerList({ customers, showOwner }: { customers: CustomerRow[]; showOwner: boolean }) {
  return (
    <ul className="divide-y divide-line">
      {customers.map((c) => (
        <li key={c.id} className="flex items-start gap-3 px-4 py-3.5 sm:px-5">
          <Link href={`/customers/${c.id}`} className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="truncate font-medium text-ink hover:text-pay">{c.full_name}</span>
              <CustomerStatusBadge status={c.status} />
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span className="tabular text-slate">{formatMobile(c.mobile)}</span>
              <Stars value={c.rating} />
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              {c.district && (
                <span className="inline-flex items-center gap-1 text-slate">
                  <MapPin className="size-3.5" aria-hidden />
                  {c.district}
                </span>
              )}
              <FollowUpLabel date={c.next_follow_up} />
              {showOwner && <span className="text-slate">· {c.owner_name}</span>}
            </div>
            {c.last_note && <p className="mt-1 line-clamp-1 text-sm text-slate">“{c.last_note}”</p>}
          </Link>
          <a
            href={`tel:+91${c.mobile}`}
            className="grid size-11 shrink-0 place-items-center rounded-xl bg-pay-50 text-pay hover:bg-pay hover:text-white"
            aria-label={`Call ${c.full_name}`}
          >
            <Phone className="size-5" />
          </a>
        </li>
      ))}
    </ul>
  );
}
