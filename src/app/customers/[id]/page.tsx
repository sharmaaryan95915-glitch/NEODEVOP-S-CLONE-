import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MapPin, MessageSquareText, Phone } from "lucide-react";
import { requireProfile } from "@/lib/auth/session";
import { assignableOwners, getCustomer, listCustomerUpdates } from "@/lib/data/customers";
import { STATUS_LABEL } from "@/lib/customers";
import { formatMobile } from "@/lib/auth/identity";
import { formatDate, formatDateTime } from "@/lib/format";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Notice } from "@/components/ui/form-message";
import { buttonClass } from "@/components/ui/button";
import { Stars } from "@/components/customers/stars";
import { CustomerStatusBadge, FollowUpLabel } from "@/components/customers/customer-status";
import { UpdateForm } from "@/components/customers/update-form";
import { CustomerForm } from "@/components/customers/customer-form";

export const metadata: Metadata = { title: "Customer" };

export default async function CustomerPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const me = await requireProfile();
  const { id } = await params;
  const { created } = await searchParams;
  const customer = await getCustomer(id);
  if (!customer) notFound();
  const [updates, owners] = await Promise.all([listCustomerUpdates(id), me.role === "telecaller" ? [] : assignableOwners()]);

  return (
    <>
      <PageHeader
        title={customer.full_name}
        description={<span className="flex flex-wrap items-center gap-2"><CustomerStatusBadge status={customer.status} /><Stars value={customer.rating} /></span>}
        back={{ href: "/customers", label: "Customers" }}
        actions={
          <a href={`tel:+91${customer.mobile}`} className={buttonClass("primary")}>
            <Phone className="size-4" aria-hidden />Call {formatMobile(customer.mobile)}
          </a>
        }
      />
      {created && <div className="mb-6"><Notice tone="success">Customer saved. Log each call below to keep the history.</Notice></div>}

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Log an update" description="Change the stage, stars or follow-up date after each call." />
            <CardBody className="py-5">
              <UpdateForm customerId={customer.id} status={customer.status} rating={customer.rating} />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title={`History (${updates.length})`} />
            {updates.length === 0 ? (
              <CardBody><p className="text-sm text-slate">No updates yet.</p></CardBody>
            ) : (
              <ol className="divide-y divide-line">
                {updates.map((u) => (
                  <li key={u.id} className="px-5 py-3.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <CustomerStatusBadge status={u.status} />
                      {u.rating && <Stars value={u.rating} />}
                      <span className="ml-auto text-xs text-slate">{formatDateTime(u.created_at)}</span>
                    </div>
                    {u.note && (
                      <p className="mt-2 flex gap-2 text-sm text-body">
                        <MessageSquareText className="mt-0.5 size-4 shrink-0 text-slate" aria-hidden />
                        <span className="whitespace-pre-line">{u.note}</span>
                      </p>
                    )}
                    <p className="mt-1 text-xs text-slate">
                      {u.author_name}
                      {u.next_follow_up && ` · next follow-up ${formatDate(u.next_follow_up)}`}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Details" />
            <CardBody>
              <dl className="space-y-3 text-sm">
                <div><dt className="text-slate">Mobile</dt><dd className="tabular font-medium text-ink">{formatMobile(customer.mobile)}</dd></div>
                <div><dt className="text-slate">District</dt><dd className="text-ink">{customer.district ?? "—"}</dd></div>
                <div>
                  <dt className="text-slate">Address</dt>
                  <dd className="flex gap-1.5 whitespace-pre-line text-ink">
                    {customer.address ? <><MapPin className="mt-0.5 size-4 shrink-0 text-slate" aria-hidden />{customer.address}</> : "—"}
                  </dd>
                </div>
                <div><dt className="text-slate">Stage</dt><dd className="text-ink">{STATUS_LABEL[customer.status]}</dd></div>
                <div><dt className="text-slate">Next follow-up</dt><dd>{customer.next_follow_up ? <FollowUpLabel date={customer.next_follow_up} /> : "—"}</dd></div>
                <div><dt className="text-slate">Assigned to</dt><dd className="text-ink">{customer.owner_name}</dd></div>
                <div><dt className="text-slate">Added</dt><dd className="text-ink">{formatDate(customer.created_at)} by {customer.created_by_name}</dd></div>
              </dl>
            </CardBody>
            <details className="border-t border-line">
              <summary className="cursor-pointer px-5 py-3 text-sm font-medium text-pay hover:text-pay-dark">Edit details</summary>
              <div className="px-5 pb-5">
                <CustomerForm customer={customer} owners={owners} />
              </div>
            </details>
          </Card>
        </div>
      </div>
    </>
  );
}
