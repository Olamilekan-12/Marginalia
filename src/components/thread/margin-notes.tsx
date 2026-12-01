import { DocIcon } from "@/components/icons";
import { Tag } from "@/components/ui/tag";
import type { Source } from "@/lib/desk/queries";

/** The marginal column: for each marker in the answer, where it came from and the exact words, highlighted. */
export function MarginNotes({ sources, inline = false }: { sources: Source[]; inline?: boolean }) {
  if (!sources.length) return null;
  return (
    <aside aria-label="Sources for this answer" className={inline ? "mt-6 border-t border-rule pt-4" : "mt-6 border-t border-rule pt-4 lg:mt-1 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0"}>
      <ol className="grid gap-5">
        {sources.map((s) => (
          <li key={s.n} className="text-[13px] leading-snug">
            <p className="flex items-center gap-2 text-ink-2">
              <Tag tone="marker">{s.n}</Tag>
              <DocIcon className="size-3.5 shrink-0" />
              <span className="min-w-0 truncate font-medium text-ink" title={s.title}>
                {s.title}
              </span>
            </p>
            <p className="mt-1.5 text-ink-2">
              {s.page !== null && <span className="mr-1 font-mono text-[11px] text-ink-3">p. {s.page}</span>}
              &ldquo;<span className="bg-marker px-0.5 text-marker-ink [box-decoration-break:clone]">{s.quote}</span>&rdquo;
            </p>
          </li>
        ))}
      </ol>
    </aside>
  );
}
