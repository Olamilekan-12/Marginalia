import { bestSentence, lowerFirst, rankHits } from "./language";

export type Hit = { passage_id: string; document_id: string; document_title: string; page: number | null; body: string; rank: number };
export type Source = { n: number; passageId: string; title: string; page: number | null; quote: string };
export type Composition = { text: string; sources: Source[]; refused: boolean };
export type Variant = "concise" | "thorough";

const LIMIT: Record<Variant, number> = { concise: 2, thorough: 4 };

const CLOSINGS = ["If you want more detail, ask about any one of these.", "Ask a follow-up and I will look more closely at a single source.", "That is what your library says on this."];
const hashOf = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);

const strip = (s: string) => s.replace(/[.!?]+$/, "");

/** The wording that introduces each source, varied so a list of findings does not read like a template. */
function lead(i: number, title: string, page: number | null, repeatsDocument: boolean): string {
  if (repeatsDocument) return "The same document adds that ";
  const options = [`According to **${title}**, `, `**${title}** notes that `, page ? `On page ${page} of **${title}**, ` : `In **${title}**, `];
  return options[i % options.length];
}

/**
 * Write an answer from retrieved passages. Every sentence is lifted from a real passage and every
 * claim carries the marker of the passage it came from, so the answer can be checked line by line.
 * When nothing in the library touches the question it says so plainly instead of guessing.
 */
export function composeAnswer(question: string, terms: string[], hits: Hit[], variant: Variant = "thorough", opts: { documents?: number } = {}): Composition {
  const sources: Source[] = [];
  const claims: { text: string; n: number; doc: string }[] = [];
  const used = new Set<string>();

  for (const hit of rankHits(hits, terms)) {
    if (sources.length >= LIMIT[variant]) break;
    const found = bestSentence(hit.body, terms, used);
    if (!found) continue;
    used.add(found.sentence);
    const n = sources.length + 1;
    sources.push({ n, passageId: hit.passage_id, title: hit.document_title, page: hit.page, quote: found.sentence });
    const repeats = claims.some((c) => c.doc === hit.document_id);
    claims.push({ n, doc: hit.document_id, text: `${lead(claims.length, hit.document_title, hit.page, repeats)}${lowerFirst(strip(found.sentence))} [${n}].` });
  }

  if (!sources.length) {
    const none = opts.documents === 0 ? "Your library is empty, so there is nothing for me to search yet. Upload a document and ask again." : "I could not find anything in your documents that answers that. Try different words, or upload a document that covers it.";
    return { text: none, sources: [], refused: true };
  }

  const count = sources.length;
  if (variant === "concise") return { text: claims.map((c) => c.text).join(" "), sources, refused: false };

  const intro = count === 1 ? "One passage in your documents speaks to this." : `${count} passages in your documents speak to this.`;
  const bullets = claims.map((c) => `- ${c.text}`).join("\n");
  return { text: `${intro}\n\n${bullets}\n\n${CLOSINGS[hashOf(question) % CLOSINGS.length]}`, sources, refused: false };
}
