import Link from "next/link";
import { ChevronIcon, ReportIcon } from "@/components/icons";
import { NotebookArt } from "@/components/index/notebook-art";
import { Button } from "@/components/ui/button";
import { Tag } from "@/components/ui/tag";
import { VARIANT_LABEL } from "@/lib/desk/compare";
import type { Thread } from "@/lib/desk/queries";
import { buildReport } from "@/lib/reports/build";
import { AnswerBody } from "./answer-body";
import { CompareCard } from "./compare-card";
import { MarginNotes } from "./margin-notes";
import { MessageActions } from "./message-actions";

type Props = {
  thread: Thread;
  /** A question whose old answer is being replaced, so the stale one steps aside. */
  replacing?: string;
  /** Answers the live turn is showing right now, so their half-written saved copies stay out of view. */
  hide?: ReadonlySet<string>;
  /** A turn is on screen below, so the empty-thread message would be wrong. */
  answering?: boolean;
  /** Nothing else may be asked while an answer is being written. */
  busy: boolean;
  onRetry: (questionId: string) => void;
  onKeep: (answerId: string) => void;
  onDiscard: (questionId: string) => void;
  onMakeReport: () => void;
  /** True while the report is being saved. */
  makingReport: boolean;
};

/** One conversation: each question as a heading, each answer in reading type with its sources in the margin. */
export function ThreadView({
  thread,
  replacing,
  hide,
  answering = false,
  busy,
  onRetry,
  onKeep,
  onDiscard,
  onMakeReport,
  makingReport,
}: Props) {
  const questions = thread.messages.filter((m) => m.role === "user").length;
  const cited = thread.messages.reduce((n, m) => n + m.sources.length, 0);
  const visible = thread.messages.filter(
    (m, i, all) =>
      !hide?.has(m.id) &&
      !(
        m.role === "assistant" &&
        replacing &&
        (m.reply_to === replacing || (m.reply_to === null && all[i - 1]?.id === replacing))
      ),
  );

  const reportBlock = thread.comparisons.length ? "Keep one of the compared answers first." : busy ? "Wait for the answer to finish." : buildReport(thread) === null ? "Ask a question first." : null;

  const comparisonFor = (questionId: string) => {
    const c = thread.comparisons.find((x) => x.questionId === questionId);
    return c && replacing !== questionId && !c.answers.some((a) => hide?.has(a.id)) ? c : undefined;
  };

  return (
    <article aria-labelledby="thread-title">
      <header className="mb-8 border-b border-rule pb-5">
        <Link
          href="/desk"
          className="mb-4 inline-flex items-center gap-1 text-[14px] text-ink-2 hover:text-ink lg:hidden"
        >
          <ChevronIcon className="size-4 rotate-180" />
          All conversations
        </Link>
        <h2 id="thread-title" className="font-serif text-[2rem] leading-[1.15] tracking-[-0.01em]">
          {thread.title}
        </h2>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p className="text-[13px] text-ink-3">
            {questions} {questions === 1 ? "question" : "questions"}
            {cited > 0 && (
              <>
                {" "}
                · {cited} {cited === 1 ? "source" : "sources"} cited
              </>
            )}
          </p>
          <div className="flex items-center gap-3">
            {reportBlock && thread.messages.length > 0 && <span className="text-[12px] text-ink-3">{reportBlock}</span>}
            <Button tone="outline" size="sm" disabled={reportBlock !== null || makingReport} onClick={onMakeReport}>
              <ReportIcon className="size-4" />
              Make a report
            </Button>
          </div>
        </div>
      </header>

      {thread.messages.length === 0 && thread.comparisons.length === 0 ? (
        answering ? null : (
          <div className="py-12 text-center">
            <NotebookArt className="mx-auto w-48" />
            <p className="mt-6 font-serif text-2xl">Nothing asked here yet</p>
            <p className="mx-auto mt-2 max-w-sm text-[15px] text-ink-2">
              Questions you ask will appear here, each answer set beside the passages it came from.
            </p>
          </div>
        )
      ) : (
        <div className="grid gap-9">
          {visible.map((m, i) => {
            if (m.role === "user") {
              const next = visible[i + 1];
              const comparison = comparisonFor(m.id);
              const unanswered =
                (!next || next.role === "user") &&
                replacing !== m.id &&
                !comparison &&
                !thread.comparisons.some((c) => c.questionId === m.id);
              return (
                <div key={m.id} className="grid gap-4">
                  <h3 className="border-l-2 border-pen pl-4 font-serif text-[1.4rem] leading-snug">
                    {m.content}
                  </h3>
                  {comparison && (
                    <CompareCard
                      comparison={comparison}
                      busy={busy}
                      onKeep={onKeep}
                      onDiscard={onDiscard}
                    />
                  )}
                  {unanswered && (
                    <MessageActions
                      note="No answer was written for this question."
                      disabled={busy}
                      onRetry={() => onRetry(m.id)}
                      retryLabel="Ask again"
                    />
                  )}
                </div>
              );
            }
            const question = visible[i - 1];
            return (
              <div
                key={m.id}
                className="grid grid-cols-[minmax(0,1fr)] gap-x-8 lg:grid-cols-[minmax(0,1fr)_17rem]"
              >
                <div className="min-w-0">
                  {m.variant && <Tag className="mb-3">Kept: {VARIANT_LABEL[m.variant]}</Tag>}
                  <AnswerBody content={m.content} streaming={m.status === "streaming"} />
                  <MessageActions
                    text={m.content}
                    note={
                      m.status === "stopped"
                        ? "You stopped this answer."
                        : m.status === "failed"
                          ? "This answer could not be finished."
                          : m.status === "streaming"
                            ? "Still being written."
                            : undefined
                    }
                    disabled={busy || m.status === "streaming"}
                    onRetry={question?.role === "user" ? () => onRetry(question.id) : undefined}
                    retryLabel={m.status === "complete" ? "Write it again" : "Try again"}
                  />
                </div>
                <MarginNotes sources={m.sources} />
              </div>
            );
          })}
        </div>
      )}
    </article>
  );
}
