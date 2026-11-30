import { DocIcon } from "@/components/icons";
import { Cite } from "@/components/ui/cite";
import { Tag } from "@/components/ui/tag";

/** A static specimen of what the product produces: a claim, the passage behind it, and where it came from. */
export function AnswerSpecimen() {
  return (
    <figure aria-label="Example of a sourced answer" className="relative">
      {/* Two sheets of paper stacked behind the top one. */}
      <div aria-hidden className="absolute inset-0 translate-x-2.5 translate-y-2.5 rounded-[4px] border border-rule bg-paper-2" />
      <div aria-hidden className="absolute inset-0 translate-x-1.5 translate-y-1.5 rounded-[4px] border border-rule bg-card" />
      <div className="relative rounded-[4px] border border-rule-strong bg-card">
        <div className="border-b border-rule px-5 py-4">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-ink-3">You asked</p>
          <p className="mt-1 font-serif text-[19px] leading-snug">Did the larger trial change the dosing guidance?</p>
        </div>

        <div className="grid gap-5 px-5 py-5 sm:grid-cols-[1fr_11.5rem]">
          <p className="font-serif text-[17px] leading-[1.65] text-ink">
            The 2024 phase III trial <Cite n={1}>found no benefit above 40 mg</Cite>, and adverse events rose at the higher dose. The authors therefore{" "}
            <Cite n={2}>recommend keeping the current ceiling</Cite> until the longer follow-up reports.
          </p>

          <aside aria-label="Sources" className="grid content-start gap-3 border-t border-rule pt-4 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
            {[
              { n: 1, doc: "Trial report.pdf", page: "p. 14", quote: "no additional benefit was observed above 40 mg daily" },
              { n: 2, doc: "Trial report.pdf", page: "p. 21", quote: "we recommend the current ceiling remain" },
            ].map((s) => (
              <div key={s.n} className="text-[12.5px] leading-snug">
                <p className="flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.06em] text-ink-2">
                  <DocIcon className="size-3.5" />
                  <span className="truncate">{s.doc}</span>
                  <Tag tone="marker">{s.n}</Tag>
                </p>
                <p className="mt-1 text-ink-2">
                  <span className="text-ink-3">{s.page}</span> &ldquo;<span className="bg-marker px-0.5 text-marker-ink">{s.quote}</span>&rdquo;
                </p>
              </div>
            ))}
          </aside>
        </div>

        <figcaption className="flex items-center justify-between border-t border-rule px-5 py-3 text-[12px] text-ink-3">
          <span>2 claims, 2 sources</span>
          <span className="font-mono">every number links to its page</span>
        </figcaption>
      </div>
    </figure>
  );
}
