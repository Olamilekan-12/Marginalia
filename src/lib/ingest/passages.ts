export type Passage = { ordinal: number; page: number; body: string };
export type SplitOptions = { target?: number; hardMax?: number };

const PAGE_BREAK = /\f/;

/** Collapse line wraps and runs of spaces, which PDF extraction scatters everywhere, but keep the words intact. */
const tidy = (s: string) => s.replace(/\r\n?/g, "\n").replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, " ").trim();

/** Sentence boundary: terminal punctuation, optional closing quote or bracket, then whitespace and a capital or digit. */
const SENTENCE = /(?<=[.!?]["')\]]?)\s+(?=[A-Z0-9"'(\[])/;

/** Cut an over-long run of text at the last space before the limit, so no word is ever split. */
function cutAt(text: string, max: number): string[] {
  const out: string[] = [];
  let rest = text;
  while (rest.length > max) {
    let cut = rest.lastIndexOf(" ", max);
    if (cut < max * 0.5) cut = max; // a single enormous token: split it rather than loop forever
    out.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) out.push(rest);
  return out;
}

/** Break one paragraph into pieces no longer than `target`, preferring sentence boundaries. */
function splitParagraph(paragraph: string, target: number, hardMax: number): string[] {
  if (paragraph.length <= target) return [paragraph];
  const pieces: string[] = [];
  let current = "";
  for (const sentence of paragraph.split(SENTENCE)) {
    if ((current ? current.length + 1 : 0) + sentence.length <= target) {
      current = current ? `${current} ${sentence}` : sentence;
      continue;
    }
    if (current) pieces.push(current);
    current = "";
    if (sentence.length > hardMax) pieces.push(...cutAt(sentence, hardMax));
    else current = sentence;
  }
  if (current) pieces.push(current);
  return pieces;
}

/**
 * Turn extracted text into passages for search and citation. A form feed (\f) marks a page break, which
 * is how PDF text arrives. Passages never span pages, so a citation's page number is always exact.
 * Short paragraphs are merged up to `target` characters so a passage carries enough context to be useful.
 */
export function splitIntoPassages(text: string, { target = 900, hardMax = 3500 }: SplitOptions = {}): Passage[] {
  const passages: Passage[] = [];
  text.split(PAGE_BREAK).forEach((pageText, i) => {
    const page = i + 1;
    const paragraphs = pageText
      .replace(/\r\n?/g, "\n")
      .split(/\n\s*\n/)
      .map(tidy)
      .filter(Boolean)
      .flatMap((p) => splitParagraph(p, target, hardMax));

    let buffer = "";
    const flush = () => {
      if (buffer) passages.push({ ordinal: passages.length, page, body: buffer });
      buffer = "";
    };
    for (const p of paragraphs) {
      if (buffer && buffer.length + 2 + p.length > target) flush();
      buffer = buffer ? `${buffer}\n\n${p}` : p;
    }
    flush();
  });
  return passages;
}

/** The sentence in `body` that contains `needle` (case-insensitive), for quoting evidence verbatim. */
/**
 * Sentences of a passage, in order. Paragraph breaks are boundaries too: a heading line like
 * "Results: safety" has no full stop, and without this it would be glued onto the sentence below it.
 */
export function splitSentences(body: string): string[] {
  return body
    .split(/\n{2,}/)
    .flatMap((paragraph) => paragraph.split(SENTENCE))
    .map((s) => s.trim())
    .filter(Boolean);
}

export function sentenceContaining(body: string, needle: string): string | null {
  const n = needle.toLowerCase();
  return splitSentences(body).find((s) => s.toLowerCase().includes(n)) ?? null;
}
