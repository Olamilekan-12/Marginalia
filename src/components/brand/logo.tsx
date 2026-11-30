import { cx } from "@/lib/cx";

/** A page with a margin rule and a red-pen loop round one line: the annotation is the point. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={cx("size-7 shrink-0", className)}>
      <rect x="5.5" y="3.5" width="21" height="25" rx="4" className="fill-card stroke-rule-strong" />
      <path d="M11.5 3.5v25" className="stroke-pen" strokeWidth="1.4" />
      <path d="M15.5 10h7M15.5 15h5M15.5 24h6" className="stroke-ink-3" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M14.2 19.6c1.9-1.9 7.6-2.2 9.2.1 1.3 1.9-3.3 3.4-6.4 2.9-2.7-.4-4.3-1.7-2.8-3z" className="stroke-pen" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="font-serif text-[17px] font-medium tracking-[-0.01em]">Marginalia</span>
    </span>
  );
}
