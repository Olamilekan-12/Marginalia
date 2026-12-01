import type { ThreadMessage } from "./queries";

/** Two answers to one question, waiting for the reader to keep one. */
export type Comparison = { questionId: string; answers: ThreadMessage[] };

const ORDER = { concise: 0, thorough: 1 } as const;

/**
 * Group unkept answers by the question they reply to. Brief comes before detailed, always, so the
 * columns do not swap places between the live view and the saved one. Answers with no question to hang
 * from are ignored: they cannot be shown in any sensible place.
 */
export function groupComparisons(unkept: ThreadMessage[]): Comparison[] {
  const byQuestion = new Map<string, ThreadMessage[]>();
  for (const m of unkept) {
    if (m.role !== "assistant" || !m.reply_to) continue;
    byQuestion.set(m.reply_to, [...(byQuestion.get(m.reply_to) ?? []), m]);
  }
  return [...byQuestion].map(([questionId, answers]) => ({
    questionId,
    answers: [...answers].sort((a, b) => (ORDER[a.variant ?? "thorough"] ?? 1) - (ORDER[b.variant ?? "thorough"] ?? 1) || a.created_at.localeCompare(b.created_at)),
  }));
}

export const VARIANT_LABEL = { concise: "Brief", thorough: "Detailed" } as const;
