"use client";

import { Button } from "@/components/ui/button";
import { VARIANT_LABEL, type Comparison } from "@/lib/desk/compare";
import { ComparePanel, type Column } from "./compare-panel";

const HINT = { concise: "Short and direct", thorough: "Every passage that applies" } as const;

type Props = { comparison: Comparison; busy: boolean; onKeep: (answerId: string) => void; onDiscard: (questionId: string) => void };

/** Two finished answers and the choice between them. Nothing is kept until one is picked. */
export function CompareCard({ comparison, busy, onKeep, onDiscard }: Props) {
  const columns: Column[] = comparison.answers.map((a, i) => {
    const variant = a.variant ?? (i === 0 ? "concise" : "thorough");
    return { key: a.id, label: VARIANT_LABEL[variant], hint: HINT[variant], content: a.content, sources: a.sources, status: a.status === "streaming" ? "writing" : (a.status as Column["status"]) };
  });

  return (
    <div className="grid gap-6">
      <p className="font-serif text-[1.05rem] italic text-ink-2">{comparison.answers.length > 1 ? "Two answers to the same question. Keep the one you prefer." : "Keep this answer, or discard it and ask again."}</p>
      <ComparePanel
        columns={columns}
        footer={(i) => {
          const a = comparison.answers[i];
          return (
            <div className="mt-5">
              <Button tone="ink" disabled={busy || a.status === "streaming" || !a.content.trim()} onClick={() => onKeep(a.id)}>
                Keep the {columns[i].label.toLowerCase()} answer
              </Button>
            </div>
          );
        }}
      />
      <div>
        <Button tone="plain" disabled={busy} onClick={() => onDiscard(comparison.questionId)} className="text-[14px] text-ink-2">
          Discard both
        </Button>
      </div>
    </div>
  );
}
