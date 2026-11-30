export type Piece = { kind: "text"; text: string } | { kind: "claim"; text: string; n: number };

const MARKER = /\[(\d{1,2})\]/g;
// The end of a sentence: terminal punctuation, an optional closing quote or bracket, then space and a new sentence start.
const SENTENCE_END = /[.!?]["')\]]?\s+(?=[A-Z0-9"'(])/g;
// Connective words that open a clause but are not part of the claim being sourced.
const LEAD = /^[\s,;:]*(?:(?:and|but|while|so|yet|which)\s+)?/i;

/**
 * Split an answer into plain text and "claims". A claim is the clause that ends in a [n] marker: it
 * gets the highlighter, so what each source supports is visible at a glance. A marker that is still
 * being typed (`[1` mid-stream) stays plain text until it closes.
 */
export function segmentAnswer(content: string): Piece[] {
  const pieces: Piece[] = [];
  const push = (p: Piece) => {
    const last = pieces[pieces.length - 1];
    if (p.kind === "text" && last?.kind === "text") last.text += p.text;
    else if (p.text !== "" || p.kind === "claim") pieces.push(p);
  };

  let cursor = 0;
  for (const m of content.matchAll(MARKER)) {
    const raw = content.slice(cursor, m.index);

    // Anything before the last sentence boundary belongs to earlier sentences, not to this claim.
    let boundary = 0;
    for (const s of raw.matchAll(SENTENCE_END)) boundary = s.index + s[0].length;
    const sentenceEnd = raw.slice(0, boundary);
    const rest = raw.slice(boundary);
    const lead = rest.match(LEAD)?.[0] ?? "";
    const claim = rest.slice(lead.length).trimEnd();
    const trailing = rest.slice(lead.length + claim.length);

    push({ kind: "text", text: sentenceEnd + lead });
    push({ kind: "claim", text: claim, n: Number(m[1]) });
    // Whitespace between the claim and its marker is dropped so the marker hugs the claim.
    void trailing;
    cursor = m.index + m[0].length;
  }
  push({ kind: "text", text: content.slice(cursor) });
  return pieces;
}

/** The distinct marker numbers an answer uses, in order of first appearance. */
export const markersIn = (content: string): number[] => [...new Set([...content.matchAll(MARKER)].map((m) => Number(m[1])))];
