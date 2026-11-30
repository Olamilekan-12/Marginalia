"use client";

import { CloseIcon } from "@/components/icons";
import { cx } from "@/lib/cx";
import { useNotes, type Tone } from "@/stores/notes";

const edge: Record<Tone, string> = { plain: "border-l-ink-3", good: "border-l-good", alert: "border-l-alert" };

/** Notifications as slips of paper pinned to the bottom of the page. One polite live region announces them. */
export function NotesRail() {
  const slips = useNotes((s) => s.slips);
  const drop = useNotes((s) => s.drop);
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-3 bottom-3 z-50 flex flex-col items-start gap-2 sm:inset-x-auto sm:bottom-5 sm:left-16">
      {slips.map((n) => (
        <div key={n.id} role={n.tone === "alert" ? "alert" : undefined} className={cx("pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-[3px] border border-l-[3px] border-rule-strong bg-card py-3 pl-4 pr-2 shadow-[3px_3px_0_0_var(--rule)] animate-[slip_200ms_ease-out]", edge[n.tone])}>
          <p className="flex-1 text-[14px] leading-snug">{n.text}</p>
          {n.action && (
            <button type="button" onClick={() => { n.action!.run(); drop(n.id); }} className="shrink-0 px-1 text-[14px] font-medium text-ink underline decoration-pen decoration-2 underline-offset-4">
              {n.action.label}
            </button>
          )}
          <button type="button" onClick={() => drop(n.id)} aria-label="Dismiss" className="grid size-6 shrink-0 place-items-center rounded-[3px] text-ink-3 hover:text-ink">
            <CloseIcon className="size-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
