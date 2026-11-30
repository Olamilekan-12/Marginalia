import { cx } from "@/lib/cx";

/**
 * An inline citation: the claim it supports gets the yellow marker, the number sits beside it like a
 * footnote mark. Marker colour is reserved for this, so sourced text looks the same everywhere.
 */
export function Cite({ n, children, className }: { n: number; children: React.ReactNode; className?: string }) {
  return (
    <span className={cx("rounded-[2px] bg-marker px-0.5 text-marker-ink [box-decoration-break:clone]", className)}>
      {children}
      <sup className="ml-0.5 font-mono text-[0.62em] font-medium">{n}</sup>
    </span>
  );
}
