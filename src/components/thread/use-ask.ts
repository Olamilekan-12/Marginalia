"use client";

import { useReducer, useRef } from "react";
import { createDecoder } from "@/lib/ask/protocol";
import { idleLive, liveReducer } from "@/lib/ask/live";

export type AskResult = "sent" | "rejected" | "busy";

/**
 * Sends a question and feeds the streamed answer into the live state. Stopping aborts the request;
 * the server notices the closed connection and saves what was written as a stopped answer.
 */
export function useAsk(conversationId: string) {
  const [live, dispatch] = useReducer(liveReducer, idleLive);
  const inflight = useRef<AbortController | null>(null);

  async function ask(question: string, options: { retryOf?: string; compare?: boolean } = {}): Promise<AskResult> {
    const { retryOf, compare } = options;
    if (inflight.current) return "busy";
    const control = new AbortController();
    inflight.current = control;
    dispatch({ type: "begin", question, retryOf, compare });
    let accepted = false;
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ conversationId, question, retryOf, compare }),
        signal: control.signal,
      });
      if (!res.ok || !res.body) {
        dispatch({ type: "error", message: res.status === 401 ? "Your session has ended. Sign in again to keep asking." : "The library could not be reached. Try again in a moment." });
        return "rejected";
      }
      const decode = createDecoder();
      const body = res.body.pipeThrough(new TextDecoderStream()).getReader();
      for (;;) {
        const { done, value } = await body.read();
        if (done) break;
        for (const event of decode(value)) {
          if (event.type === "accepted") accepted = true;
          dispatch(event);
        }
      }
      // If the stream ended without finishing every answer, say so rather than leave them looking busy.
      dispatch({ type: "closed" });
    } catch {
      if (control.signal.aborted) dispatch({ type: "stopped" });
      else dispatch({ type: "error", message: "The connection dropped before the answer was finished." });
    } finally {
      inflight.current = null;
    }
    return accepted ? "sent" : "rejected";
  }

  return { live, ask, stop: () => inflight.current?.abort(), reset: () => dispatch({ type: "reset" }) };
}
