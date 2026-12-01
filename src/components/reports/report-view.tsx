"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { deleteReport, renameReport } from "@/app/(desk)/reports/actions";
import { AnswerBody } from "@/components/thread/answer-body";
import { ChevronIcon, CopyIcon, DocIcon, EditIcon, TrashIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Tag } from "@/components/ui/tag";
import { reportDate, reportFilename, toMarkdown } from "@/lib/reports/markdown";
import type { SavedReport } from "@/lib/reports/queries";
import { notes } from "@/stores/notes";

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** A report as a document: findings first, then each question with its answer, then every source once. */
export function ReportView({ report }: { report: SavedReport }) {
  const router = useRouter();
  const [title, setTitle] = useState(report.title);
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState(report.title);
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  const { body } = report;

  if (!body) {
    return (
      <div role="alert" className="mx-auto max-w-md border-l-2 border-alert py-2 pl-5">
        <p className="font-serif text-2xl">This report could not be read</p>
        <p className="mt-2 text-[15px] text-ink-2">Its contents are not in a shape this page understands. You can remove it from the list.</p>
        <Link href="/reports" className="mt-4 inline-block text-[14px] underline underline-offset-4">
          Back to your reports
        </Link>
      </div>
    );
  }

  const markdown = () => toMarkdown(title, body, reportDate(report.created_at));

  function download() {
    const url = URL.createObjectURL(new Blob([markdown()], { type: "text/markdown;charset=utf-8" }));
    const link = Object.assign(document.createElement("a"), { href: url, download: reportFilename(title) });
    link.click();
    URL.revokeObjectURL(url);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(markdown());
      notes.good("Report copied as Markdown");
    } catch {
      notes.alert("Could not copy. Download the file instead.");
    }
  }

  function saveTitle() {
    const next = draft.trim();
    if (next === title) return setRenaming(false);
    start(async () => {
      const result = await renameReport(report.id, next);
      if (!result.ok) return void notes.alert(result.message);
      setTitle(result.value.title);
      setRenaming(false);
      router.refresh();
    });
  }

  function remove() {
    start(async () => {
      const result = await deleteReport(report.id);
      if (!result.ok) return void notes.alert(result.message);
      notes.say("Report removed");
      router.push("/reports");
    });
  }

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-rule pb-4 print:hidden">
        <Link href="/reports" className="inline-flex items-center gap-1 text-[14px] text-ink-2 hover:text-ink">
          <ChevronIcon className="size-4 rotate-180" />
          All reports
        </Link>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px]">
          <Button tone="plain" onClick={download} className="text-[13px]">
            Download .md
          </Button>
          <Button tone="plain" onClick={copy} className="inline-flex items-center gap-1.5 text-[13px]">
            <CopyIcon className="size-3.5" />
            Copy
          </Button>
          <Button tone="plain" onClick={() => window.print()} className="text-[13px]">
            Print
          </Button>
          <Button tone="plain" onClick={() => (setDraft(title), setRenaming(true))} className="inline-flex items-center gap-1.5 text-[13px]">
            <EditIcon className="size-3.5" />
            Rename
          </Button>
          <Button tone="plain" onClick={() => setConfirming(true)} className="inline-flex items-center gap-1.5 text-[13px] text-ink-2">
            <TrashIcon className="size-3.5" />
            Delete
          </Button>
        </div>
      </div>

      {confirming && (
        <div role="group" aria-label="Delete this report" className="mb-8 border-l-2 border-alert pl-4 print:hidden">
          <p className="text-[14px] text-ink-2">Delete this report? The conversation it came from is not affected.</p>
          <div className="mt-2 flex gap-2">
            <Button tone="danger" size="sm" disabled={pending} onClick={remove}>
              Delete
            </Button>
            <Button tone="outline" size="sm" autoFocus onClick={() => setConfirming(false)}>
              Keep it
            </Button>
          </div>
        </div>
      )}

      <article aria-labelledby="report-title">
        <header className="border-b-[3px] border-double border-ink/80 pb-5">
          {renaming ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveTitle();
              }}
              className="grid gap-3 print:hidden"
            >
              <label htmlFor="report-rename" className="sr-only">
                Report title
              </label>
              <input
                id="report-rename"
                autoFocus
                value={draft}
                maxLength={120}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => e.key === "Escape" && setRenaming(false)}
                className="w-full border-b border-rule-strong bg-transparent pb-1 font-serif text-[2.2rem] leading-tight outline-none focus:border-pen"
              />
              <div className="flex gap-2">
                <Button type="submit" tone="ink" size="sm" disabled={pending}>
                  Save title
                </Button>
                <Button tone="outline" size="sm" onClick={() => setRenaming(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <h1 id="report-title" className="font-serif text-[2.4rem] leading-[1.1] tracking-[-0.015em] sm:text-[2.9rem]">
              {title}
            </h1>
          )}
          <p className="mt-3 font-mono text-[12px] text-ink-3">
            {count(body.summary.questions, "question")}  ·  {count(body.summary.sources, "source")}  ·  {count(body.summary.documents, "document")}  ·  {reportDate(report.created_at)}
            {report.conversation_id && (
              <>
                {"  ·  "}
                <Link href={`/desk/${report.conversation_id}`} className="underline underline-offset-4 print:hidden">
                  open the conversation
                </Link>
              </>
            )}
          </p>
        </header>

        {body.summary.findings.length > 0 && (
          <section aria-labelledby="findings" className="mt-8">
            <h2 id="findings" className="font-serif text-[1.5rem] tracking-[-0.01em]">
              Key findings
            </h2>
            <ul className="mt-4 grid gap-3">
              {body.summary.findings.map((f, i) => (
                <li key={i} className="border-l-2 border-pen pl-4 font-serif text-[1.1rem] leading-relaxed">
                  {f}
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="mt-10 grid gap-10">
          {body.sections.map((s, i) => (
            <section key={i} aria-labelledby={`q-${i}`} className="break-inside-avoid-page">
              <h2 id={`q-${i}`} className="mb-4 flex gap-3 font-serif text-[1.45rem] leading-snug">
                <span aria-hidden className="text-pen">
                  {i + 1}.
                </span>
                {s.question}
              </h2>
              <AnswerBody content={s.answer} sourceHref={(n) => `#source-${n}`} />
              {s.status === "stopped" && <p className="mt-3 text-[13px] text-ink-2">This answer was stopped before it finished.</p>}
            </section>
          ))}
        </div>

        {body.summary.omitted > 0 && <p className="mt-8 text-[14px] text-ink-2">{count(body.summary.omitted, "later question")} left out to keep the report to a readable length.</p>}

        {body.sources.length > 0 && (
          <section aria-labelledby="sources" className="mt-12 border-t-2 border-ink pt-5">
            <h2 id="sources" className="font-serif text-[1.5rem] tracking-[-0.01em]">
              Sources
            </h2>
            <ol className="mt-5 grid gap-5">
              {body.sources.map((s) => (
                <li key={s.n} id={`source-${s.n}`} className="scroll-mt-6 text-[14px] leading-snug target:outline target:outline-2 target:outline-offset-4 target:outline-pen">
                  <p className="flex items-center gap-2 text-ink-2">
                    <Tag tone="marker">{s.n}</Tag>
                    <DocIcon className="size-3.5 shrink-0" />
                    <span className="min-w-0 font-medium text-ink">{s.title}</span>
                    {s.page !== null && <span className="font-mono text-[11px] text-ink-3">p. {s.page}</span>}
                  </p>
                  <p className="mt-1.5 text-ink-2">
                    &ldquo;<span className="bg-marker px-0.5 text-marker-ink [box-decoration-break:clone]">{s.quote}</span>&rdquo;
                  </p>
                </li>
              ))}
            </ol>
          </section>
        )}
      </article>
    </div>
  );
}
