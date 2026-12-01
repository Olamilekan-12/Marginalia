import { Fragment } from "react";
import { Cite } from "@/components/ui/cite";
import { parseBlocks, parseInline } from "@/lib/thread/markdown";
import { segmentAnswer } from "@/lib/thread/segments";

function Inline({ text }: { text: string }) {
  return parseInline(text).map((part, i) =>
    part.kind === "strong" ? (
      <strong key={i} className="font-semibold">
        {part.text}
      </strong>
    ) : part.kind === "em" ? (
      <em key={i}>{part.text}</em>
    ) : part.kind === "code" ? (
      <code key={i} className="rounded-[2px] bg-paper-2 px-1 font-mono text-[0.85em]">
        {part.text}
      </code>
    ) : (
      <Fragment key={i}>{part.text}</Fragment>
    ),
  );
}

/** Text with [n] markers: the clause before a marker gets the highlighter, a bare marker becomes a footnote mark. */
function Marked({ text, sourceHref }: { text: string; sourceHref?: (n: number) => string }) {
  return segmentAnswer(text).map((piece, i) =>
    piece.kind === "text" ? (
      <Inline key={i} text={piece.text} />
    ) : piece.text ? (
      <Cite key={i} n={piece.n} href={sourceHref?.(piece.n)}>
        <Inline text={piece.text} />
      </Cite>
    ) : (
      <sup key={i} className="rounded-[2px] bg-marker px-1 font-mono text-[0.62em] font-medium text-marker-ink">
        {sourceHref ? (
          <a href={sourceHref(piece.n)} aria-label={`Source ${piece.n}`}>
            {piece.n}
          </a>
        ) : (
          piece.n
        )}
      </sup>
    ),
  );
}

/**
 * An answer in reading type. The reader builds data (never HTML), so rendering is plain text nodes.
 * While streaming, the last block carries the pen nib.
 */
export function AnswerBody({ content, streaming = false, sourceHref }: { content: string; streaming?: boolean; sourceHref?: (n: number) => string }) {
  const blocks = parseBlocks(content);
  const last = blocks.length - 1;
  const nib = (i: number) => (streaming && i === last ? "nib" : undefined);

  return (
    <div className="grid min-w-0 gap-4 font-serif text-[1.125rem] leading-[1.7] text-ink">
      {blocks.map((b, i) => {
        if (b.kind === "heading")
          return (
            <h4 key={i} className={`font-serif text-[1.25rem] font-semibold leading-snug ${nib(i) ?? ""}`}>
              <Marked sourceHref={sourceHref} text={b.text} />
            </h4>
          );
        if (b.kind === "list") {
          const List = b.ordered ? "ol" : "ul";
          return (
            <List key={i} className={`grid gap-2 pl-6 ${b.ordered ? "list-decimal" : "list-disc"} marker:text-ink-3`}>
              {b.items.map((item, j) => (
                <li key={j} className={`pl-1 ${streaming && i === last && j === b.items.length - 1 ? "nib" : ""}`}>
                  <Marked sourceHref={sourceHref} text={item} />
                </li>
              ))}
            </List>
          );
        }
        if (b.kind === "quote")
          return (
            <blockquote key={i} className={`border-l-2 border-rule-strong pl-4 italic text-ink-2 ${nib(i) ?? ""}`}>
              <Marked sourceHref={sourceHref} text={b.text} />
            </blockquote>
          );
        if (b.kind === "code")
          return (
            <pre key={i} className="overflow-x-auto rounded-[3px] bg-paper-2 p-3 font-mono text-[13px] leading-relaxed">
              <code>{b.text}</code>
            </pre>
          );
        return (
          <p key={i} className={nib(i)}>
            <Marked sourceHref={sourceHref} text={b.text} />
          </p>
        );
      })}
    </div>
  );
}
