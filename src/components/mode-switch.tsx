"use client";

import { useSyncExternalStore } from "react";
import { MoonIcon, SunIcon } from "@/components/icons";
import { cx } from "@/lib/cx";
import { MODE_KEY, type Mode } from "@/lib/theme";

const watchers = new Set<() => void>();
const subscribe = (cb: () => void) => {
  watchers.add(cb);
  return () => void watchers.delete(cb);
};
const current = (): Mode => (document.documentElement.getAttribute("data-mode") === "ink" ? "ink" : "paper");

function choose(mode: Mode) {
  if (mode === "ink") document.documentElement.setAttribute("data-mode", "ink");
  else document.documentElement.removeAttribute("data-mode");
  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch {}
  watchers.forEach((w) => w());
}

/** Two labelled choices rather than a mystery icon. The server snapshot is "paper", matching the markup. */
export function ModeSwitch({ className }: { className?: string }) {
  const mode = useSyncExternalStore(subscribe, current, () => "paper" as Mode);
  const options: { value: Mode; label: string; icon: React.ReactNode }[] = [
    { value: "paper", label: "Paper", icon: <SunIcon className="size-4" /> },
    { value: "ink", label: "Ink", icon: <MoonIcon className="size-4" /> },
  ];
  return (
    <div role="radiogroup" aria-label="Colour mode" className={cx("inline-flex items-center gap-4 text-[13px]", className)}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={mode === o.value} onClick={() => choose(o.value)} className={cx("flex items-center gap-1.5 border-b pb-0.5 transition-colors", mode === o.value ? "border-pen text-ink" : "border-transparent text-ink-3 hover:text-ink")}>
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  );
}
