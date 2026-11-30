"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteDocument } from "@/app/(desk)/library/actions";
import type { DocumentRow } from "@/lib/library/queries";
import { notes } from "@/stores/notes";
import { DocumentRowItem } from "./document-row";
import { UploadPanel } from "./upload-panel";

const POLL_MS = 2500;

/** The shelf: what you have uploaded, what can be searched, and the way to add more. */
export function LibraryView({ ownerId, documents }: { ownerId: string; documents: DocumentRow[] }) {
  const router = useRouter();
  const [retrying, setRetrying] = useState<ReadonlySet<string>>(new Set());
  const [removing, setRemoving] = useState<ReadonlySet<string>>(new Set());
  const [, startTransition] = useTransition();

  const shown = documents.filter((d) => !removing.has(d.id));
  const anyReading = documents.some((d) => d.status === "processing");
  const searchable = documents.filter((d) => d.status === "ready").length;

  // A document being read on another tab or device finishes without us; keep looking until it does.
  useEffect(() => {
    if (!anyReading) return;
    const timer = setInterval(() => router.refresh(), POLL_MS);
    return () => clearInterval(timer);
  }, [anyReading, router]);

  const toggle = (set: ReadonlySet<string>, id: string, on: boolean) => {
    const next = new Set(set);
    if (on) next.add(id);
    else next.delete(id);
    return next;
  };

  async function retry(id: string) {
    setRetrying((s) => toggle(s, id, true));
    try {
      const res = await fetch("/api/ingest", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ documentId: id }) });
      if (!res.ok) notes.alert("The library could not be reached. Try again in a moment.");
    } catch {
      notes.alert("The library could not be reached. Try again in a moment.");
    } finally {
      setRetrying((s) => toggle(s, id, false));
      router.refresh();
    }
  }

  function remove(doc: DocumentRow) {
    setRemoving((s) => toggle(s, doc.id, true));
    startTransition(async () => {
      const result = await deleteDocument(doc.id);
      if (!result.ok) {
        setRemoving((s) => toggle(s, doc.id, false));
        notes.alert(result.message);
        return;
      }
      notes.say(`Removed ${doc.title}`);
      router.refresh();
      setRemoving((s) => toggle(s, doc.id, false));
    });
  }

  return (
    <div className="mx-auto max-w-3xl">
      <header className="mb-6">
        <h1 className="font-serif text-[2.25rem] leading-tight tracking-[-0.01em]">Library</h1>
        <p className="mt-1 text-[14px] text-ink-3">
          {documents.length === 0 ? "Nothing here yet." : `${documents.length} ${documents.length === 1 ? "document" : "documents"}, ${searchable} searchable.`}
        </p>
      </header>

      <UploadPanel ownerId={ownerId} compact={shown.length > 0} onSettled={() => router.refresh()} />

      {shown.length > 0 && (
        <ul aria-label="Your documents" className="mt-8 border-t border-ink/80">
          {shown.map((d) => (
            <DocumentRowItem key={d.id} doc={d} busy={retrying.has(d.id)} onRetry={() => retry(d.id)} onRemove={() => remove(d)} />
          ))}
        </ul>
      )}
    </div>
  );
}
