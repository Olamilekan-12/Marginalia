import type { HTMLAttributes } from "react";
import { cx } from "@/lib/cx";

type Tone = "plain" | "pen" | "marker" | "good" | "caution" | "alert" | "cool";

const tones: Record<Tone, string> = {
  plain: "border-rule-strong text-ink-2",
  pen: "border-pen/50 bg-pen-wash text-pen",
  marker: "border-transparent bg-marker text-marker-ink",
  good: "border-good/40 text-good",
  caution: "border-caution/45 text-caution",
  alert: "border-alert/45 text-alert",
  cool: "border-cool/40 text-cool",
};

/** A label-maker tag: square corners, small caps, mono. Deliberately not a pill. */
export function Tag({ tone = "plain", className, ...props }: HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return (
    <span
      className={cx("inline-flex items-center gap-1 rounded-[2px] border px-1.5 py-px font-mono text-[10.5px] font-medium uppercase leading-[1.6] tracking-[0.08em]", tones[tone], className)}
      {...props}
    />
  );
}
