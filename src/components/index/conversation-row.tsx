"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { EditIcon, PinIcon, TrashIcon } from "@/components/icons";
import { cx } from "@/lib/cx";
import type { ConversationRow } from "@/lib/desk/conversations";
import { when } from "@/lib/when";

const tool = "grid size-8 place-items-center rounded-[3px] text-ink-3 transition-colors hover:bg-paper-2 hover:text-ink";

/**
 * One entry in the index: a link to the conversation, with pin, rename and delete beside it. Rename
 * happens in place. Enter or leaving the field saves, Escape cancels, and an unchanged or empty
 * title is quietly dropped so a stray click cannot erase a name.
 */
export function ConversationEntry({ row, active, onRename, onPin, onRemove }: { row: ConversationRow; active: boolean; onRename: (title: string) => void; onPin: () => void; onRemove: () => void }) {
  const [editing, setEditing] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const finished = useRef(false);

  const commit = (value: string) => {
    if (finished.current) return;
    finished.current = true;
    setEditing(false);
    const next = value.trim();
    if (next && next !== row.title) onRename(next);
  };

  return (
    <li className="group relative border-b border-rule">
      {editing ? (
        <div className="py-2.5 pl-3 pr-2">
          <input
            ref={input}
            autoFocus
            aria-label={`Rename "${row.title}"`}
            defaultValue={row.title}
            maxLength={120}
            onFocus={(e) => e.currentTarget.select()}
            onBlur={(e) => commit(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") commit(e.currentTarget.value);
              if (e.key === "Escape") {
                finished.current = true;
                setEditing(false);
              }
            }}
            className="w-full border-b-2 border-pen bg-transparent py-1 font-serif text-[16px] outline-none focus-visible:outline-none"
          />
          <p className="mt-1 text-[12px] text-ink-3">Enter to save, Escape to cancel</p>
        </div>
      ) : (
        <>
          <Link href={`/desk/${row.id}`} aria-current={active ? "page" : undefined} className={cx("block border-l-2 py-3 pl-3 pr-3 transition-colors", active ? "border-pen bg-paper-2" : "border-transparent hover:bg-paper-2/60")}>
            <span className="line-clamp-2 font-serif text-[16px] leading-snug">{row.title}</span>
            <span className="mt-0.5 block text-[12px] text-ink-3" suppressHydrationWarning>
              {when(row.last_message_at)}
            </span>
          </Link>
          <div className="absolute right-1 top-2 flex rounded-[3px] bg-paper-2 opacity-0 shadow-[-10px_0_8px_-4px_var(--paper-2)] transition-opacity focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
            <button type="button" aria-pressed={row.pinned} aria-label={row.pinned ? `Unpin "${row.title}"` : `Pin "${row.title}"`} onClick={onPin} className={cx(tool, row.pinned && "text-pen")}>
              <PinIcon className="size-4" />
            </button>
            <button
              type="button"
              aria-label={`Rename "${row.title}"`}
              onClick={() => {
                finished.current = false;
                setEditing(true);
              }}
              className={tool}
            >
              <EditIcon className="size-4" />
            </button>
            <button type="button" aria-label={`Delete "${row.title}"`} onClick={onRemove} className={cx(tool, "hover:text-alert")}>
              <TrashIcon className="size-4" />
            </button>
          </div>
        </>
      )}
    </li>
  );
}
