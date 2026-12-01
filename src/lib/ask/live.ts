import type { Source, Variant } from "@/lib/model/compose";
import type { AskEvent } from "./protocol";

/**
 * What the reader sees while an answer is being written, kept apart from the saved thread. The saved
 * thread comes from the server; this is only the turn in flight, and it steps aside once the server
 * has the finished messages. A turn has one lane normally, and two when comparing.
 */
export type LaneStatus = "writing" | "complete" | "stopped" | "failed";
export type Lane = { text: string; sources: Source[]; status: LaneStatus; variant: Variant | null };

export type LiveState = {
  phase: "idle" | "searching" | "streaming" | "finishing" | "failed";
  question: string;
  retryOf?: string;
  /** Whether the reader asked to compare, so the screen can make room before the lanes exist. */
  compare: boolean;
  userMessageId?: string;
  assistantIds: string[];
  lanes: Lane[];
  notice?: string;
};

export const idleLive: LiveState = { phase: "idle", question: "", compare: false, assistantIds: [], lanes: [] };

export type LiveAction = AskEvent | { type: "begin"; question: string; retryOf?: string; compare?: boolean } | { type: "stopped" } | { type: "closed" } | { type: "reset" };

const DROPPED = "The connection dropped before the answer was finished.";

const patchLane = (lanes: Lane[], i: number, change: (l: Lane) => Lane) => lanes.map((l, k) => (k === i ? change(l) : l));

/** Once no lane is still writing, the turn is over: finishing if anything survived, failed if nothing did. */
function settle(state: LiveState): LiveState {
  if (state.lanes.some((l) => l.status === "writing")) return state;
  const survived = state.lanes.some((l) => l.status === "complete" || l.status === "stopped");
  return survived ? { ...state, phase: "finishing" } : { ...state, phase: "failed", notice: state.notice ?? DROPPED };
}

export function liveReducer(state: LiveState, action: LiveAction): LiveState {
  switch (action.type) {
    case "begin":
      return { ...idleLive, phase: "searching", question: action.question, retryOf: action.retryOf, compare: Boolean(action.compare) };
    case "reset":
      return idleLive;
    case "accepted":
      return { ...state, userMessageId: action.userMessageId };
    case "searching":
      return { ...state, phase: "searching" };
    case "writing":
      return {
        ...state,
        assistantIds: action.assistantMessageIds,
        // Two ids means two lanes, labelled in the order the server wrote them. One id means a single answer, even when comparing was asked for.
        lanes: action.assistantMessageIds.map((_, i) => ({ text: "", sources: [], status: "writing" as const, variant: action.assistantMessageIds.length === 2 ? (i === 0 ? "concise" : "thorough") : null })),
      };
    case "delta":
      return { ...state, phase: "streaming", lanes: patchLane(state.lanes, action.lane ?? 0, (l) => ({ ...l, text: l.text + action.text })) };
    case "cite": {
      const i = action.lane ?? 0;
      return { ...state, lanes: patchLane(state.lanes, i, (l) => (l.sources.some((s) => s.n === action.source.n) ? l : { ...l, sources: [...l.sources, action.source].sort((a, b) => a.n - b.n) })) };
    }
    case "title":
      return state;
    case "done":
      return settle({ ...state, lanes: patchLane(state.lanes, action.lane ?? 0, (l) => ({ ...l, status: action.status })) });
    case "error": {
      // With a lane, only that answer failed and the other may still finish. Without one, the whole turn did.
      if (action.lane === undefined || state.lanes.length < 2) return { ...state, phase: "failed", notice: action.message, lanes: state.lanes.map((l) => (l.status === "writing" ? { ...l, status: "failed" as const } : l)) };
      return settle({ ...state, notice: action.message, lanes: patchLane(state.lanes, action.lane, (l) => ({ ...l, status: "failed" })) });
    }
    case "stopped": {
      // Nothing was written, so there is nothing to keep on screen. With text, it waits for the saved copy.
      const kept = state.assistantIds.length > 0 && state.lanes.some((l) => l.text.trim());
      return kept ? { ...state, phase: "finishing", lanes: state.lanes.map((l) => (l.status === "writing" ? { ...l, status: "stopped" as const } : l)) } : idleLive;
    }
    case "closed":
      // The stream ended. Anything still marked writing never got its ending, so it did not finish.
      return state.phase === "searching" || state.phase === "streaming" ? settle({ ...state, notice: DROPPED, lanes: state.lanes.map((l) => (l.status === "writing" ? { ...l, status: "failed" as const } : l)) }) : state;
  }
}

/** True while the live turn is still being written. */
export const isBusy = (s: LiveState) => s.phase === "searching" || s.phase === "streaming";
/** All the text written so far, for effects that need to notice any change. */
export const writtenLength = (s: LiveState) => s.lanes.reduce((n, l) => n + l.text.length, 0);
