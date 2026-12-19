import type { Metadata } from "next";
import { requireProfile } from "@/lib/auth/session";
import { assignableOwners } from "@/lib/data/customers";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardBody } from "@/components/ui/card";
import { CustomerForm } from "@/components/customers/customer-form";

export const metadata: Metadata = { title: "Add customer" };

export default async function NewCustomerPage() {
  const me = await requireProfile();
  const owners = (await assignableOwners()).filter((o) => o.id !== me.id);
  return (
    <>
      <PageHeader
        title="Add customer"
        description="Basic details first, then where the conversation stands."
        back={{ href: "/customers", label: "Customers" }}
      />
      <Card className="max-w-2xl">
        <CardBody className="py-6">
          <CustomerForm owners={owners} selfLabel={`Me (${me.full_name})`} />
        </CardBody>
      </Card>
    </>
  );
}
