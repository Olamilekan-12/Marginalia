"use client";

import { useEffect, useId, useRef, useState } from "react";
import { signOut } from "@/app/(access)/actions";
import { ModeSwitch } from "@/components/mode-switch";
import { Button } from "@/components/ui/button";
import { cx } from "@/lib/cx";

/** The reader's corner of the masthead: who is signed in, the colour mode, and the way out. */
export function ReaderMenu({ email }: { email: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button ref={trigger} type="button" aria-expanded={open} aria-controls={open ? panel : undefined} aria-label="Account" onClick={() => setOpen((o) => !o)} className={cx("grid size-9 place-items-center rounded-[3px] border font-serif text-[15px] uppercase transition-colors", open ? "border-ink bg-ink text-paper" : "border-rule-strong text-ink hover:border-ink")}>
        {email[0] ?? "?"}
      </button>
      {open && (
        <div id={panel} className="absolute right-0 top-[calc(100%+8px)] z-30 w-72 rounded-[4px] border border-rule-strong bg-card p-4 shadow-[4px_4px_0_0_var(--rule)]">
          <p className="text-[12px] text-ink-3">Signed in as</p>
          <p className="truncate font-mono text-[13px]" title={email}>
            {email}
          </p>
          <div className="my-4 border-t border-rule pt-4">
            <p className="mb-2 text-[12px] text-ink-3">Colour</p>
            <ModeSwitch />
          </div>
          <form action={signOut}>
            <Button type="submit" tone="outline" size="sm" className="w-full">
              Sign out
            </Button>
          </form>
        </div>
      )}
    </div>
  );
}
