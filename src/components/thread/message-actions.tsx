"use client";

import { CopyIcon, RetryIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { notes } from "@/stores/notes";

type Props = { text?: string; note?: string; disabled?: boolean; onRetry?: () => void; retryLabel?: string };

/** Small actions under an answer, and an honest line when it did not finish cleanly. */
export function MessageActions({ text, note, disabled, onRetry, retryLabel = "Try again" }: Props) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-ink-3">
      {note && <p className="text-ink-2">{note}</p>}
      {onRetry && (
        <Button tone="plain" disabled={disabled} onClick={onRetry} className="inline-flex items-center gap-1.5 text-[13px]">
          <RetryIcon className="size-3.5" />
          {retryLabel}
        </Button>
      )}
      {text && (
        <Button
          tone="plain"
          className="inline-flex items-center gap-1.5 text-[13px]"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text);
              notes.good("Answer copied");
            } catch {
              notes.alert("Could not copy. Select the text and copy it by hand.");
            }
          }}
        >
          <CopyIcon className="size-3.5" />
          Copy
        </Button>
      )}
    </div>
  );
}
