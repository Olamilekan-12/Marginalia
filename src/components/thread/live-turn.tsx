import type { LiveState } from "@/lib/ask/live";
import { AnswerBody } from "./answer-body";
import { MarginNotes } from "./margin-notes";

/** The turn in flight: the question as typed, then the answer as it is written, sources arriving in the margin. */
export function LiveTurn({ live, showQuestion }: { live: LiveState; showQuestion: boolean }) {
  const waiting = live.phase === "searching" && !live.text;
  return (
    <div className="grid gap-9" aria-busy={live.phase === "searching" || live.phase === "streaming"}>
      {showQuestion && (
        <h3 className="animate-[slip_0.25s_ease-out] border-l-2 border-pen pl-4 font-serif text-[1.4rem] leading-snug">{live.question}</h3>
      )}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-x-8 lg:grid-cols-[minmax(0,1fr)_17rem]">
        {waiting ? (
          <div className="grid gap-2.5 py-1" aria-hidden>
            <div className="ghost h-4 w-4/5" />
            <div className="ghost h-4 w-3/5" />
            <p className="mt-1 text-[13px] text-ink-3">Looking through your library</p>
          </div>
        ) : (
          <AnswerBody content={live.text} streaming={live.phase === "streaming"} />
        )}
        <MarginNotes sources={live.sources} />
      </div>
    </div>
  );
}
