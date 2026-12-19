import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { listActiveByRole } from "@/lib/data/employees";
import { teamOptions } from "@/lib/data/teams";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardBody } from "@/components/ui/card";
import { CreateEmployeeForm } from "./create-employee-form";

export const metadata: Metadata = { title: "Add employee" };

export default async function NewEmployeePage() {
  await requireRole("admin");
  const [managers, teams] = await Promise.all([listActiveByRole("sales_manager"), teamOptions()]);
  return (
    <>
      <PageHeader
        title="Add employee"
        description="Creates a login for their mobile number. Share the temporary password with them privately; they can change it after signing in."
        back={{ href: "/admin/employees", label: "Employees" }}
      />
      <Card className="max-w-2xl">
        <CardBody className="py-6">
          <CreateEmployeeForm managers={managers} teams={teams} />
        </CardBody>
      </Card>
    </>
  );
}
