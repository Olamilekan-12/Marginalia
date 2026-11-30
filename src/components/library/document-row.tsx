"use client";

import { useState } from "react";
import { AlertIcon, DocIcon, RetryIcon, SpinnerIcon, TrashIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Tag } from "@/components/ui/tag";
import { formatBytes } from "@/lib/ingest/files";
import type { DocumentRow } from "@/lib/library/queries";
import { when } from "@/lib/when";

const KIND: Record<string, string> = { "application/pdf": "PDF", "text/plain": "Text", "text/markdown": "Markdown" };

type Props = { doc: DocumentRow; busy: boolean; onRetry: () => void; onRemove: () => void };

/** One document as a catalogue entry: what it is, whether it can be searched yet, and the two things you can do to it. */
export function DocumentRowItem({ doc, busy, onRetry, onRemove }: Props) {
  const [confirming, setConfirming] = useState(false);
  const reading = doc.status === "processing" || busy;
  const facts = [KIND[doc.mime] ?? "File", doc.page_count ? `${doc.page_count} ${doc.page_count === 1 ? "page" : "pages"}` : null, doc.status === "ready" ? `${doc.passages} ${doc.passages === 1 ? "passage" : "passages"}` : null, formatBytes(doc.bytes), when(doc.created_at)].filter(Boolean);

  return (
    <li className="border-b border-rule py-4">
      <div className="flex items-start gap-4">
        <span className="mt-1 grid size-10 shrink-0 place-items-center border border-rule-strong bg-card text-ink-2" aria-hidden>
          <DocIcon className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h3 className="min-w-0 break-words font-serif text-[1.2rem] leading-snug">{doc.title}</h3>
            {reading ? (
              <Tag tone="caution">
                <SpinnerIcon className="size-3" />
                Reading
              </Tag>
            ) : doc.status === "ready" ? (
              <Tag tone="good">Searchable</Tag>
            ) : doc.status === "failed" ? (
              <Tag tone="alert">Not readable</Tag>
            ) : (
              <Tag>Waiting</Tag>
            )}
          </div>
          <p className="mt-1 font-mono text-[12px] text-ink-3">{facts.join("  ·  ")}</p>
          <p className="mt-0.5 truncate text-[13px] text-ink-3" title={doc.filename}>
            {doc.filename}
          </p>
          {doc.status === "failed" && !reading && doc.error && (
            <p role="alert" className="mt-2 flex items-start gap-1.5 text-[14px] text-alert">
              <AlertIcon className="mt-0.5 size-4 shrink-0" />
              {doc.error}
            </p>
          )}

          {confirming ? (
            <div role="group" aria-label={`Remove ${doc.title}`} className="mt-3 border-l-2 border-alert pl-3">
              <p className="text-[14px] text-ink-2">Remove this document? Answers that quoted it keep their words but lose these sources.</p>
              <div className="mt-2 flex gap-2">
                <Button tone="danger" size="sm" onClick={onRemove}>
                  Remove
                </Button>
                <Button tone="outline" size="sm" autoFocus onClick={() => setConfirming(false)}>
                  Keep it
                </Button>
              </div>
            </div>
          ) : (
            <div className="mt-2 flex items-center gap-4 text-[13px]">
              {(doc.status === "failed" || doc.status === "uploaded") && (
                <Button tone="plain" disabled={reading} onClick={onRetry} className="inline-flex items-center gap-1.5 text-[13px]">
                  <RetryIcon className="size-3.5" />
                  Read it again
                </Button>
              )}
              <Button tone="plain" disabled={reading} onClick={() => setConfirming(true)} aria-label={`Remove ${doc.title}`} className="inline-flex items-center gap-1.5 text-[13px] text-ink-2">
                <TrashIcon className="size-3.5" />
                Remove
              </Button>
            </div>
          )}
        </div>
      </div>
    </li>
  );
}
