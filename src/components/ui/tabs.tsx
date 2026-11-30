"use client";

import { useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "@/lib/cx";

export type TabItem<T extends string> = { value: T; label: string; count?: number; icon?: ReactNode };

/**
 * Underline tabs following the ARIA tabs pattern: one tab stop, arrow keys and Home/End move between
 * tabs, and each tab names the panel it controls. Selection follows focus, which suits cheap panels.
 */
export function Tabs<T extends string>({ label, value, onValueChange, items, className }: { label: string; value: T; onValueChange: (v: T) => void; items: readonly TabItem<T>[]; className?: string }) {
  const base = useId();
  const refs = useRef(new Map<T, HTMLButtonElement>());
  const index = items.findIndex((i) => i.value === value);

  function onKeyDown(e: KeyboardEvent) {
    const last = items.length - 1;
    const to: Record<string, number> = { ArrowRight: index >= last ? 0 : index + 1, ArrowLeft: index <= 0 ? last : index - 1, Home: 0, End: last };
    if (!(e.key in to)) return;
    e.preventDefault();
    const next = items[to[e.key]];
    onValueChange(next.value);
    refs.current.get(next.value)?.focus();
  }

  return (
    <div role="tablist" aria-label={label} onKeyDown={onKeyDown} className={cx("flex gap-5 border-b border-rule", className)}>
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            ref={(el) => {
              if (el) refs.current.set(item.value, el);
              else refs.current.delete(item.value);
            }}
            type="button"
            role="tab"
            id={`${base}-tab-${item.value}`}
            aria-selected={active}
            aria-controls={`${base}-panel-${item.value}`}
            tabIndex={active ? 0 : -1}
            onClick={() => onValueChange(item.value)}
            className={cx("-mb-px flex items-center gap-2 border-b-2 pb-2.5 pt-1 text-sm transition-colors", active ? "border-pen font-medium text-ink" : "border-transparent text-ink-2 hover:text-ink")}
          >
            {item.icon}
            {item.label}
            {item.count !== undefined && <span className="font-mono text-[11px] text-ink-3">{item.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** The id a Tabs panel should use, so aria-controls resolves. */
export const panelId = (baseId: string, value: string) => `${baseId}-panel-${value}`;
