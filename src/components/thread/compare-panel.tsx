import type { ReactNode } from "react";
import { cx } from "@/lib/cx";
import type { Source } from "@/lib/desk/queries";
import { AnswerBody } from "./answer-body";
import { MarginNotes } from "./margin-notes";

export type Column = {
  key: string;
  label: string;
  hint: string;
  content: string;
  sources: Source[];
  /** "waiting" means nothing has been written yet. */
  status: "waiting" | "writing" | "complete" | "stopped" | "failed";
};

const NOTE: Partial<Record<Column["status"], string>> = { stopped: "You stopped this answer.", failed: "This answer could not be finished." };

/**
 * Two answers side by side, each with its own sources underneath. The live view and the saved
 * comparison both draw this, so nothing moves when one takes over from the other.
 */
export function ComparePanel({ columns, footer }: { columns: Column[]; footer?: (index: number) => ReactNode }) {
  return (
    <div role="group" aria-label="Two answers to compare" className="grid gap-x-8 gap-y-10 lg:grid-cols-2">
      {columns.map((c, i) => (
        <section key={c.key} aria-label={`${c.label} answer`} className={cx("min-w-0", i > 0 && "lg:border-l lg:border-rule lg:pl-8")}>
          <header className="mb-4 flex flex-wrap items-baseline gap-x-3 border-b-2 border-ink pb-2">
            <h4 className="font-serif text-[1.2rem] leading-tight">{c.label}</h4>
            <span className="text-[13px] text-ink-3">{c.hint}</span>
          </header>
          {c.status === "waiting" ? (
            <div className="grid gap-2.5 py-1" aria-hidden>
              <div className="ghost h-4 w-4/5" />
              <div className="ghost h-4 w-3/5" />
            </div>
          ) : (
            <AnswerBody content={c.content} streaming={c.status === "writing"} />
          )}
          {NOTE[c.status] && <p className="mt-3 text-[13px] text-ink-2">{c.content.trim() ? NOTE[c.status] : "Nothing was written for this one."}</p>}
          <MarginNotes sources={c.sources} inline />
          {footer?.(i)}
        </section>
      ))}
    </div>
  );
}
