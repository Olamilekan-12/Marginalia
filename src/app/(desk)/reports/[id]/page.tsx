import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReportView } from "@/components/reports/report-view";
import { serverDb } from "@/lib/db/server";
import { loadReport, reportIdSchema } from "@/lib/reports/queries";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  if (!reportIdSchema.safeParse(id).success) return { title: "Report" };
  const { data } = await (await serverDb()).from("reports").select("title").eq("id", id).maybeSingle();
  return { title: data?.title ?? "Report" };
}

export default async function ReportPage({ params }: Props) {
  const { id } = await params;
  if (!reportIdSchema.safeParse(id).success) notFound();
  const report = await loadReport(await serverDb(), id);
  // Not found covers both "never existed" and "belongs to someone else": the page cannot tell them apart, by design.
  if (!report) notFound();
  return <ReportView report={report} />;
}
