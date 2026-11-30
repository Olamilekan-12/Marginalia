import type { HTMLAttributes } from "react";
import { cx } from "@/lib/cx";

export function Keycap({ className, ...props }: HTMLAttributes<HTMLElement>) {
  return (
    <kbd
      className={cx("inline-flex h-[1.4rem] min-w-[1.4rem] items-center justify-center rounded-[3px] border border-b-2 border-rule-strong bg-paper-2 px-1.5 font-mono text-[11px] text-ink-2", className)}
      {...props}
    />
  );
}
