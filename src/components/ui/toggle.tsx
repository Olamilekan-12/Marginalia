"use client";

import { useId } from "react";
import { cx } from "@/lib/cx";

/** A switch with a square knob and a square track, to match the label-maker corners used elsewhere. */
export function Toggle({ checked, onCheckedChange, label, hint, className }: { checked: boolean; onCheckedChange: (v: boolean) => void; label: string; hint?: string; className?: string }) {
  const id = useId();
  return (
    <div className={cx("flex items-start gap-3", className)}>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-describedby={hint ? `${id}-hint` : undefined}
        onClick={() => onCheckedChange(!checked)}
        className={cx("relative mt-0.5 h-5 w-9 shrink-0 rounded-[3px] border transition-colors", checked ? "border-pen bg-pen" : "border-rule-strong bg-paper-2")}
      >
        <span className={cx("absolute top-[2px] size-3.5 rounded-[2px] transition-[left,background] duration-150", checked ? "left-[18px] bg-pen-ink" : "left-[2px] bg-ink-3")} />
      </button>
      <label htmlFor={id} className="cursor-pointer text-sm leading-5">
        <span className="text-ink">{label}</span>
        {hint && (
          <span id={`${id}-hint`} className="block text-[13px] text-ink-3">
            {hint}
          </span>
        )}
      </label>
    </div>
  );
}
