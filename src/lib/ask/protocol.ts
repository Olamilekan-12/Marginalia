import type { Source } from "@/lib/model/compose";

/** Everything the answer stream can say, one JSON object per line. */
export type AskEvent =
  /** The question is saved. From here on, a failure leaves it in the thread, unanswered. */
  | { type: "accepted"; userMessageId: string }
  | { type: "searching" }
  /** The answers have rows and are about to stream: one id normally, two when comparing. */
  | { type: "writing"; assistantMessageIds: string[] }
  // `lane` says which answer an event belongs to. It is left out when there is only one, and means 0.
  | { type: "delta"; text: string; lane?: number }
  | { type: "cite"; source: Source; lane?: number }
  | { type: "title"; title: string }
  | { type: "done"; status: "complete" | "stopped"; lane?: number }
  | { type: "error"; message: string; lane?: number };

export const encodeEvent = (e: AskEvent) => `${JSON.stringify(e)}\n`;

const TYPES = new Set(["accepted", "searching", "writing", "delta", "cite", "title", "done", "error"]);

/**
 * Turns arbitrary chunks of a response body back into events. Network reads do not respect line
 * boundaries, so a line can arrive in two pieces; the tail is held until its newline shows up.
 * Lines that are not valid events are dropped rather than breaking the stream.
 */
export function createDecoder() {
  let tail = "";
  return (chunk: string): AskEvent[] => {
    tail += chunk;
    const lines = tail.split("\n");
    tail = lines.pop() ?? "";
    const events: AskEvent[] = [];
    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const value = JSON.parse(line);
        if (value && typeof value === "object" && TYPES.has(value.type)) events.push(value as AskEvent);
      } catch {
        // A damaged line is not worth losing the rest of the answer over.
      }
    }
    return events;
  };
}
