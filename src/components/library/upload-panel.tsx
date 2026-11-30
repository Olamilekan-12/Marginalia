"use client";

import { useRef, useState } from "react";
import { AlertIcon, CloseIcon, SpinnerIcon, UploadIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { browserDb } from "@/lib/db/browser";
import { MAX_BYTES, formatBytes } from "@/lib/ingest/files";
import { uploadDocument, type Stage, type UploadDeps } from "@/lib/library/upload";
import { cx } from "@/lib/cx";
import { TrayArt } from "./tray-art";

type Item = { key: number; name: string; size: number; stage: Stage; message?: string };
let counter = 0;

const ACCEPT = ".pdf,.txt,.text,.md,.markdown,application/pdf,text/plain,text/markdown";
const LABEL: Record<Stage, string> = { sending: "Sending", reading: "Reading the text", ready: "Done", failed: "Could not add" };

/** The drop zone and the files on their way in. Each file moves through sending and reading on its own. */
export function UploadPanel({ ownerId, compact, onSettled }: { ownerId: string; compact: boolean; onSettled: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [over, setOver] = useState(false);

  const patch = (key: number, change: Partial<Item>) => setItems((all) => all.map((i) => (i.key === key ? { ...i, ...change } : i)));
  const drop = (key: number) => setItems((all) => all.filter((i) => i.key !== key));

  async function add(list: FileList | File[]) {
    const files = Array.from(list);
    if (!files.length) return;
    const db = browserDb();
    const deps: UploadDeps = {
      ownerId,
      newId: () => crypto.randomUUID(),
      putFile: async (path, file, contentType) => ({ error: (await db.storage.from("documents").upload(path, file, { contentType, upsert: false })).error?.message ?? null }),
      removeFile: async (path) => void (await db.storage.from("documents").remove([path])),
      insertDocument: async (row) => ({ error: (await db.from("documents").insert(row)).error?.message ?? null }),
      ingest: async (documentId) => {
        const res = await fetch("/api/ingest", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ documentId }) });
        if (!res.ok) return { ok: false, message: res.status === 401 ? "Your session has ended. Sign in again." : "The library could not read that file. Try again." };
        return (await res.json()) as { ok: true } | { ok: false; message: string };
      },
    };
    await Promise.all(
      files.map(async (file) => {
        const key = ++counter;
        setItems((all) => [...all, { key, name: file.name, size: file.size, stage: "sending" }]);
        const result = await uploadDocument(file, deps, (stage) => patch(key, { stage }));
        // Once a row exists the list owns the story (it shows "failed" with a retry); before that, this line does.
        if (result.ok || result.documentId) drop(key);
        else patch(key, { stage: "failed", message: result.message });
        onSettled();
      }),
    );
  }

  return (
    <section aria-label="Add documents">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          void add(e.dataTransfer.files);
        }}
        className={cx(
          "flex flex-col items-center gap-3 border border-dashed text-center transition-colors sm:flex-row sm:text-left",
          compact ? "px-5 py-4" : "px-6 py-10 sm:gap-6 sm:px-10",
          over ? "border-pen bg-pen-wash" : "border-rule-strong bg-card",
        )}
      >
        {!compact && <TrayArt className="w-28 shrink-0" />}
        <div className="min-w-0 flex-1">
          <p className={cx("font-serif", compact ? "text-lg" : "text-2xl")}>{over ? "Let go to add them" : compact ? "Add more documents" : "Put your first document on the shelf"}</p>
          <p className="mt-1 text-[14px] text-ink-2">
            PDF, plain text or Markdown, up to {MAX_BYTES / 1024 / 1024} MB each. Drop files here or choose them.
          </p>
        </div>
        <input ref={input} type="file" multiple accept={ACCEPT} tabIndex={-1} aria-hidden className="hidden" onChange={(e) => (void add(e.target.files ?? []), (e.target.value = ""))} />
        <Button tone={compact ? "outline" : "ink"} onClick={() => input.current?.click()}>
          <UploadIcon className="size-4" />
          Choose files
        </Button>
      </div>

      {items.length > 0 && (
        <ul className="mt-3 grid gap-2" aria-label="Files being added">
          {items.map((i) => (
            <li key={i.key} className={cx("flex items-start gap-3 border px-4 py-2.5 text-[14px]", i.stage === "failed" ? "border-alert/50 bg-alert/5" : "border-rule bg-card")}>
              <span className="mt-0.5 shrink-0" aria-hidden>
                {i.stage === "failed" ? <AlertIcon className="size-4 text-alert" /> : <SpinnerIcon className="size-4 text-ink-2" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium" title={i.name}>
                  {i.name} <span className="font-normal text-ink-3">{formatBytes(i.size)}</span>
                </p>
                <p role={i.stage === "failed" ? "alert" : "status"} className={i.stage === "failed" ? "text-alert" : "text-ink-2"}>
                  {i.stage === "failed" ? i.message : LABEL[i.stage]}
                </p>
              </div>
              {i.stage === "failed" && (
                <button type="button" onClick={() => drop(i.key)} aria-label={`Dismiss ${i.name}`} className="grid size-7 shrink-0 place-items-center text-ink-2 hover:text-ink">
                  <CloseIcon className="size-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
