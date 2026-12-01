import type { Metadata } from "next";
import { ReportsView } from "@/components/reports/reports-view";
import { serverDb } from "@/lib/db/server";
import { listReports } from "@/lib/reports/queries";

export const metadata: Metadata = { title: "Reports" };

export default async function ReportsPage() {
  return <ReportsView reports={await listReports(await serverDb())} />;
}
