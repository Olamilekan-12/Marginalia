import Link from "next/link";
import { ChevronIcon } from "@/components/icons";
import { NotebookArt } from "@/components/index/notebook-art";
import type { Thread } from "@/lib/desk/queries";
import { AnswerBody } from "./answer-body";
import { MarginNotes } from "./margin-notes";

/** One conversation: each question as a heading, each answer in reading type with its sources in the margin. */
export function ThreadView({ thread }: { thread: Thread }) {
  const questions = thread.messages.filter((m) => m.role === "user").length;
  const cited = thread.messages.reduce((n, m) => n + m.sources.length, 0);

  return (
    <article aria-labelledby="thread-title">
      <header className="mb-8 border-b border-rule pb-5">
        <Link href="/desk" className="mb-4 inline-flex items-center gap-1 text-[14px] text-ink-2 hover:text-ink lg:hidden">
          <ChevronIcon className="size-4 rotate-180" />
          All conversations
        </Link>
        <h2 id="thread-title" className="font-serif text-[2rem] leading-[1.15] tracking-[-0.01em]">
          {thread.title}
        </h2>
        <p className="mt-2 text-[13px] text-ink-3">
          {questions} {questions === 1 ? "question" : "questions"}
          {cited > 0 && <> · {cited} {cited === 1 ? "source" : "sources"} cited</>}
        </p>
      </header>

      {thread.messages.length === 0 ? (
        <div className="py-12 text-center">
          <NotebookArt className="mx-auto w-48" />
          <p className="mt-6 font-serif text-2xl">Nothing asked here yet</p>
          <p className="mx-auto mt-2 max-w-sm text-[15px] text-ink-2">Questions you ask will appear here, each answer set beside the passages it came from.</p>
        </div>
      ) : (
        <div className="grid gap-9">
          {thread.messages.map((m) =>
            m.role === "user" ? (
              <h3 key={m.id} className="border-l-2 border-pen pl-4 font-serif text-[1.4rem] leading-snug">
                {m.content}
              </h3>
            ) : (
              <div key={m.id} className="grid grid-cols-[minmax(0,1fr)] gap-x-8 lg:grid-cols-[minmax(0,1fr)_17rem]">
                <AnswerBody content={m.content} streaming={m.status === "streaming"} />
                <MarginNotes sources={m.sources} />
              </div>
            ),
          )}
        </div>
      )}
    </article>
  );
}
