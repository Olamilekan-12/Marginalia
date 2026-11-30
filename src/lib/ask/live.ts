import type { Source } from "@/lib/model/compose";
import type { AskEvent } from "./protocol";

/**
 * What the reader sees while an answer is being written, kept apart from the saved thread. The saved
 * thread comes from the server; this is only the turn in flight, and it steps aside once the server
 * has the finished message.
 */
export type LiveState = {
  phase: "idle" | "searching" | "streaming" | "finishing" | "failed";
  question: string;
  retryOf?: string;
  userMessageId?: string;
  assistantId?: string;
  text: string;
  sources: Source[];
  notice?: string;
};

export const idleLive: LiveState = { phase: "idle", question: "", text: "", sources: [] };

export type LiveAction = AskEvent | { type: "begin"; question: string; retryOf?: string } | { type: "stopped" } | { type: "reset" };

export function liveReducer(state: LiveState, action: LiveAction): LiveState {
  switch (action.type) {
    case "begin":
      return { ...idleLive, phase: "searching", question: action.question, retryOf: action.retryOf };
    case "reset":
      return idleLive;
    case "accepted":
      return { ...state, userMessageId: action.userMessageId, assistantId: action.assistantMessageId };
    case "searching":
      return { ...state, phase: "searching" };
    case "delta":
      return { ...state, phase: "streaming", text: state.text + action.text };
    case "cite":
      return state.sources.some((s) => s.n === action.source.n) ? state : { ...state, sources: [...state.sources, action.source].sort((a, b) => a.n - b.n) };
    case "title":
      return state;
    case "done":
      return { ...state, phase: "finishing" };
    case "error":
      return { ...state, phase: "failed", notice: action.message };
    case "stopped":
      // Nothing was written, so there is nothing to keep on screen. With text, it waits for the saved copy.
      return state.assistantId && state.text.trim() ? { ...state, phase: "finishing" } : idleLive;
  }
}

/** True while the live turn still has something to show that the saved thread does not. */
export const isBusy = (s: LiveState) => s.phase === "searching" || s.phase === "streaming";
