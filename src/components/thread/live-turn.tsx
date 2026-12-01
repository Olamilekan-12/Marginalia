import { VARIANT_LABEL } from "@/lib/desk/compare";
import type { LiveState } from "@/lib/ask/live";
import { AnswerBody } from "./answer-body";
import { ComparePanel, type Column } from "./compare-panel";
import { MarginNotes } from "./margin-notes";

const HINT = { concise: "Short and direct", thorough: "Every passage that applies" } as const;

/** The turn in flight: the question as typed, then the answer (or two) as written, sources arriving beside them. */
export function LiveTurn({ live, showQuestion }: { live: LiveState; showQuestion: boolean }) {
  const comparing = live.lanes.length === 2 || (live.compare && live.lanes.length === 0);
  const busy = live.phase === "searching" || live.phase === "streaming";

  return (
    <div className="grid gap-9" aria-busy={busy}>
      {showQuestion && <h3 className="animate-[slip_0.25s_ease-out] border-l-2 border-pen pl-4 font-serif text-[1.4rem] leading-snug">{live.question}</h3>}
      {comparing ? <ComparePanel columns={columnsOf(live)} /> : <Single live={live} />}
    </div>
  );
}

function columnsOf(live: LiveState): Column[] {
  // Before the server has said how many answers there will be, hold two empty places.
  const lanes = live.lanes.length ? live.lanes : [{ text: "", sources: [], status: "writing" as const, variant: "concise" as const }, { text: "", sources: [], status: "writing" as const, variant: "thorough" as const }];
  return lanes.map((l, i) => {
    const variant = l.variant ?? (i === 0 ? "concise" : "thorough");
    return { key: variant, label: VARIANT_LABEL[variant], hint: HINT[variant], content: l.text, sources: l.sources, status: l.status === "writing" && !l.text ? "waiting" : l.status };
  });
}

function Single({ live }: { live: LiveState }) {
  const lane = live.lanes[0];
  const waiting = !lane || (live.phase === "searching" && !lane.text);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-x-8 lg:grid-cols-[minmax(0,1fr)_17rem]">
      {waiting ? (
        <div className="grid gap-2.5 py-1" aria-hidden>
          <div className="ghost h-4 w-4/5" />
          <div className="ghost h-4 w-3/5" />
          <p className="mt-1 text-[13px] text-ink-3">Looking through your library</p>
        </div>
      ) : (
        <AnswerBody content={lane.text} streaming={live.phase === "streaming"} />
      )}
      <MarginNotes sources={lane?.sources ?? []} />
    </div>
  );
}
