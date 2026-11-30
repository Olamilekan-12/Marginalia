"use client";

import { useSelectedLayoutSegment } from "next/navigation";
import { useState } from "react";
import { PlusIcon, SearchIcon, SpinnerIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { shelve, type ConversationRow } from "@/lib/desk/conversations";
import { ConversationEntry } from "./conversation-row";
import { NotebookArt } from "./notebook-art";
import { useConversations, useCreate, usePin, useRemove, useRename } from "./use-conversations";

function Shelf({ title, rows, children }: { title: string; rows: ConversationRow[]; children: (row: ConversationRow) => React.ReactNode }) {
  if (!rows.length) return null;
  return (
    <section aria-label={title} className="mt-5 first:mt-2">
      <h3 className="mb-1 font-serif text-[14px] italic text-ink-3">{title}</h3>
      <ul className="border-t border-rule">{rows.map(children)}</ul>
    </section>
  );
}

/** The table of contents for everything you have asked. Edits are optimistic: the page changes first, the server catches up. */
export function ConversationIndex({ initial }: { initial: ConversationRow[] }) {
  const openId = useSelectedLayoutSegment();
  const { rows } = useConversations(initial);
  const [query, setQuery] = useState("");
  const create = useCreate();
  const rename = useRename(openId);
  const pin = usePin();
  const remove = useRemove(openId);

  const { pinned, recent } = shelve(rows, query);
  const nothing = !pinned.length && !recent.length;

  const entry = (row: ConversationRow) => (
    <ConversationEntry key={row.id} row={row} active={row.id === openId} onRename={(title) => rename.mutate({ id: row.id, title })} onPin={() => pin.mutate({ id: row.id, pinned: !row.pinned })} onRemove={() => remove(row)} />
  );

  return (
    <aside aria-label="Conversation index" className="lg:sticky lg:top-6 lg:max-h-[calc(100dvh-8rem)] lg:overflow-y-auto lg:pr-1">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-serif text-[1.65rem] leading-none tracking-[-0.01em]">Conversations</h1>
        <Button tone="ink" size="sm" onClick={() => create.mutate()} disabled={create.isPending}>
          {create.isPending ? <SpinnerIcon /> : <PlusIcon className="size-4" />}
          New
        </Button>
      </div>

      {rows.length > 0 && (
        <label className="mt-5 flex items-center gap-2 border-b border-rule-strong focus-within:border-pen">
          <SearchIcon className="size-4 shrink-0 text-ink-3" />
          <span className="sr-only">Search conversations</span>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search titles" className="min-w-0 flex-1 bg-transparent py-2 text-[15px] outline-none placeholder:text-ink-3 focus-visible:outline-none" />
        </label>
      )}

      {rows.length === 0 ? (
        <div className="mt-10 text-center">
          <NotebookArt className="mx-auto w-44" />
          <p className="mt-5 font-serif text-xl">Nothing asked yet</p>
          <p className="mx-auto mt-1.5 max-w-[16rem] text-[14px] text-ink-2">Start a conversation and it will be kept here, with the sources behind every answer.</p>
        </div>
      ) : nothing ? (
        <p className="mt-8 text-[14px] text-ink-2" role="status">
          Nothing matches &ldquo;{query}&rdquo;.
        </p>
      ) : (
        <>
          <Shelf title="Pinned" rows={pinned}>{entry}</Shelf>
          <Shelf title={pinned.length ? "Everything else" : "Recent"} rows={recent}>{entry}</Shelf>
        </>
      )}
    </aside>
  );
}
