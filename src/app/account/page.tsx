import type { Metadata } from "next";
import { requireProfile } from "@/lib/auth/session";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { RoleBadge, StatusBadge } from "@/components/ui/badge";
import { Avatar } from "@/components/employees/employee-list";
import { formatMobile } from "@/lib/auth/identity";
import { formatDate, formatDateTime } from "@/lib/format";
import { ChangePasswordForm } from "./change-password-form";

export const metadata: Metadata = { title: "My profile" };

export default async function AccountPage() {
  const me = await requireProfile();
  return (
    <>
      <PageHeader title="My profile" description="Your details are managed by your Admin. You can change your own password." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardBody className="py-6">
            <div className="flex items-center gap-4">
              <Avatar name={me.full_name} size="lg" />
              <div>
                <p className="font-display text-xl font-semibold text-ink">{me.full_name}</p>
                <div className="mt-1.5 flex gap-2"><RoleBadge role={me.role} /><StatusBadge active={me.is_active} /></div>
              </div>
            </div>
            <dl className="mt-6 divide-y divide-line text-sm">
              <Row label="Mobile number (login ID)" value={<span className="tabular">{formatMobile(me.mobile)}</span>} />
              <Row label="Member since" value={formatDate(me.created_at)} />
              <Row label="Last sign-in" value={formatDateTime(me.last_login_at)} />
            </dl>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Change password" />
          <CardBody className="py-5"><ChangePasswordForm /></CardBody>
        </Card>
      </div>
    </>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-3">
      <dt className="text-slate">{label}</dt>
      <dd className="text-right font-medium text-ink">{value}</dd>
    </div>
  );
}
