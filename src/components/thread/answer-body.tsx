import { Cite } from "@/components/ui/cite";
import { segmentAnswer } from "@/lib/thread/segments";

/** An answer in reading type. Each [n] marker highlights the clause it supports, so you can see what each source backs. */
export function AnswerBody({ content, streaming = false }: { content: string; streaming?: boolean }) {
  const paragraphs = content.split(/\n{2,}/).filter((p) => p.trim());
  return (
    <div className="grid gap-4 font-serif text-[1.125rem] leading-[1.7] text-ink">
      {paragraphs.map((p, i) => (
        <p key={i} className={streaming && i === paragraphs.length - 1 ? "nib" : undefined}>
          {segmentAnswer(p).map((piece, j) =>
            piece.kind === "text" ? (
              <span key={j}>{piece.text}</span>
            ) : piece.text ? (
              <Cite key={j} n={piece.n}>
                {piece.text}
              </Cite>
            ) : (
              <sup key={j} className="rounded-[2px] bg-marker px-1 font-mono text-[0.62em] font-medium text-marker-ink">
                {piece.n}
              </sup>
            ),
          )}
        </p>
      ))}
    </div>
  );
}
