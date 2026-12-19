import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { listActiveByRole } from "@/lib/data/employees";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardBody } from "@/components/ui/card";
import { TeamForm } from "../team-form";

export const metadata: Metadata = { title: "New team" };

export default async function NewTeamPage() {
  await requireRole("admin");
  const managers = await listActiveByRole("sales_manager");
  return (
    <>
      <PageHeader title="New team" description="You can add Telecallers once the team is created." back={{ href: "/admin/teams", label: "Teams" }} />
      <Card className="max-w-2xl">
        <CardBody className="py-6">
          <TeamForm managers={managers} />
        </CardBody>
      </Card>
    </>
  );
}
