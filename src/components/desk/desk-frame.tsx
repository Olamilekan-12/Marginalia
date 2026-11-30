"use client";

import { useSelectedLayoutSegment } from "next/navigation";
import { cx } from "@/lib/cx";

/**
 * Two columns on a wide screen, one at a time on a phone. Which one is decided by the route, not by
 * state: /desk shows the index, /desk/<id> shows the conversation, and the back button just works.
 */
export function DeskFrame({ index, children }: { index: React.ReactNode; children: React.ReactNode }) {
  const reading = useSelectedLayoutSegment() !== null;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-x-10 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <div className={cx(reading ? "hidden lg:block" : "block")}>{index}</div>
      <section aria-label="Conversation" className={cx("min-w-0", !reading && "hidden lg:block")}>
        {children}
      </section>
    </div>
  );
}
