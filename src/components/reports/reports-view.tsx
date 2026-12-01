import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import type { ReportListItem } from "@/lib/reports/queries";
import { when } from "@/lib/when";
import { ReportArt } from "./report-art";

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Saved reports, newest first, each with the first thing it found so you can tell them apart at a glance. */
export function ReportsView({ reports }: { reports: ReportListItem[] }) {
  return (
    <div className="mx-auto max-w-3xl">
      <header className="mb-6">
        <h1 className="font-serif text-[2.25rem] leading-tight tracking-[-0.01em]">Reports</h1>
        <p className="mt-1 text-[14px] text-ink-3">{reports.length === 0 ? "Nothing here yet." : `${count(reports.length, "report")}, newest first.`}</p>
      </header>

      {reports.length === 0 ? (
        <div className="flex flex-col items-center border border-dashed border-rule-strong bg-card px-6 py-12 text-center">
          <ReportArt className="w-32" />
          <p className="mt-6 font-serif text-2xl">No reports yet</p>
          <p className="mt-2 max-w-sm text-[15px] text-ink-2">Open a conversation and choose Make a report. It gathers the answers you kept, with every source, into one document.</p>
          <Link href="/desk" className={`${buttonClass("ink")} mt-6`}>
            Go to your conversations
          </Link>
        </div>
      ) : (
        <ul aria-label="Your reports" className="border-t border-ink/80">
          {reports.map((r) => (
            <li key={r.id} className="border-b border-rule">
              <Link href={`/reports/${r.id}`} className="group block py-5 outline-offset-4">
                <h2 className="font-serif text-[1.3rem] leading-snug group-hover:underline group-hover:decoration-pen group-hover:decoration-2 group-hover:underline-offset-4">{r.title}</h2>
                <p className="mt-1 font-mono text-[12px] text-ink-3">
                  {r.summary ? `${count(r.summary.questions, "question")}  ·  ${count(r.summary.sources, "source")}  ·  ${count(r.summary.documents, "document")}  ·  ` : ""}
                  {when(r.created_at)}
                </p>
                {r.summary?.findings[0] && <p className="mt-2 line-clamp-2 max-w-2xl font-serif text-[1.02rem] italic text-ink-2">{r.summary.findings[0]}</p>}
                {!r.summary && <p className="mt-2 text-[14px] text-alert">This report could not be read.</p>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
