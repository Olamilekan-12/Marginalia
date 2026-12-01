import { splitSentences } from "@/lib/ingest/passages";

const STOP = new Set(
  "a about above after again against all also am an and any are aren't as at be because been before being below between both but by can could did didn't do does doesn't doing don't down during each few for from further had has have having he her here hers him his how i if in into is isn't it its itself just me more most my no nor not now of off on once only or other our out over own same she should so some such than that the their theirs them then there these they this those through to too under until up very was we were what when where which while who whom why will with would you your yours tell show give explain describe say said says mean means made make makes get got goes go find found".split(" "),
);

/** The words in a question that carry meaning: lowercase, no filler, no duplicates, order kept. */
export function keywords(question: string): string[] {
  const words = question.toLowerCase().match(/[a-z0-9][a-z0-9'-]*/g) ?? [];
  const seen = new Set<string>();
  return words.filter((w) => {
    if (STOP.has(w) || (w.length < 3 && !/\d/.test(w)) || seen.has(w)) return false;
    seen.add(w);
    return true;
  });
}

/**
 * A short follow-up like "And what about spindles?" has too little to search on, so borrow the subject
 * of the earlier questions. Newest first, capped, and never more than a handful of terms.
 */
export function expandQuery(question: string, earlier: string[]): string[] {
  const own = keywords(question);
  if (own.length >= 3) return own;
  const borrowed = earlier.flatMap((q) => keywords(q)).filter((w) => !own.includes(w));
  return [...own, ...borrowed].slice(0, 6);
}

/** Postgres websearch syntax: "or" between terms, so any one match can surface a passage and ranking sorts them. */
export const toSearchQuery = (terms: string[]) => terms.slice(0, 8).join(" or ");

/** A crude stem, enough to make "dosing", "doses" and "dose" meet, and "trials" match "trial". */
export function stem(word: string): string {
  let w = word.toLowerCase();
  // [suffix, the word must be longer than this], so short words like "need" and "bed" are left alone.
  for (const [suffix, over] of [["ing", 5], ["ed", 4], ["es", 4], ["ly", 5], ["s", 4]] as const) {
    if (w.length > over && w.endsWith(suffix)) {
      w = w.slice(0, -suffix.length);
      break;
    }
  }
  // A silent final e is what separates "dose" from the "dos" left by "doses" and "dosing".
  return w.length > 3 && w.endsWith("e") ? w.slice(0, -1) : w;
}

/** How many distinct question terms a sentence touches. The score that decides which sentence answers. */
export function relevance(sentence: string, terms: string[]): number {
  const stems = new Set((sentence.toLowerCase().match(/[a-z0-9][a-z0-9'-]*/g) ?? []).map(stem));
  const hits = terms.filter((t) => stems.has(stem(t))).length;
  const numeric = /\d/.test(sentence) && terms.some((t) => /\d/.test(t)) ? 0.5 : 0;
  return hits + numeric;
}

const COMMON_STARTERS = new Set("the a an no most several many some in on at for with without although because while when if as after before during this that these those it they we one two three each both either neither there here however therefore thus overall taken together compared among despite given based following across between per using".split(" "));

/** Lowercase the first word only when it is an ordinary sentence opener, so "Veldrin" and "REM" keep their capitals. */
export function lowerFirst(sentence: string): string {
  // "Slow-wave" and "Long-term" are ordinary compounds, almost never names.
  if (/^[A-Z][a-z]+-[a-z]+/.test(sentence)) return sentence[0].toLowerCase() + sentence.slice(1);
  const first = sentence.match(/^[A-Za-z]+/)?.[0];
  if (!first || !COMMON_STARTERS.has(first.toLowerCase())) return sentence;
  return first.toLowerCase() + sentence.slice(first.length);
}

const stemsOf = (text: string) => new Set((text.toLowerCase().match(/[a-z0-9][a-z0-9'-]*/g) ?? []).map(stem));

/**
 * Order retrieved passages for answering. Passages covering more of the question's terms come first.
 * Ties go to the passage on the topic most candidates share, then to the database's own rank.
 *
 * Passages are also screened: the terms that most candidates contain are the topic the search found
 * ("Veldrin"), and a passage touching none of them is matching on an incidental word ("tested") and is
 * not cited. With very few candidates there is nothing to learn from, so nothing is dropped.
 */
export function rankHits<T extends { body: string; rank: number }>(hits: T[], terms: string[]): T[] {
  if (hits.length < 2 || !terms.length) return [...hits];
  const sets = hits.map((h) => stemsOf(h.body));
  const df = terms.map((t) => sets.filter((set) => set.has(stem(t))).length);
  const scored = hits.map((hit, i) => {
    const matched = terms.map((t) => sets[i].has(stem(t)));
    return {
      hit,
      matched,
      count: matched.filter(Boolean).length,
      topic: matched.reduce((sum, m, k) => sum + (m ? df[k] : 0), 0),
    };
  });
  const anchors = terms.map((_, k) => df[k] / hits.length >= 0.3);
  const screened = hits.length >= 4 && anchors.some(Boolean) ? scored.filter((x) => x.matched.some((m, k) => m && anchors[k])) : scored;
  return screened.sort((a, b) => b.count - a.count || b.topic - a.topic || b.hit.rank - a.hit.rank).map((x) => x.hit);
}

/** A real sentence: it ends like one and has some length. Headings and labels are not claims. */
const isProse = (s: string) => s.length >= 25 && s.trim().split(/\s+/).length >= 6 && /[.!?]["')\]]?$/.test(s.trim());

/** The sentence of a passage that best answers the terms, or null when none touches them at all. */
export function bestSentence(body: string, terms: string[], skip: ReadonlySet<string> = new Set()): { sentence: string; score: number } | null {
  let best: { sentence: string; score: number } | null = null;
  for (const sentence of splitSentences(body)) {
    if (skip.has(sentence) || !isProse(sentence)) continue;
    const score = relevance(sentence, terms);
    if (score > 0 && (!best || score > best.score)) best = { sentence, score };
  }
  return best;
}

/** A title from the first question: tidy whitespace, cut at a word boundary, add an ellipsis if shortened. */
export function deriveTitle(question: string, max = 60): string {
  const clean = question.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean || "Untitled conversation";
  const cut = clean.slice(0, max);
  const at = cut.lastIndexOf(" ");
  return `${(at > max * 0.5 ? cut.slice(0, at) : cut).replace(/[\s,;:.-]+$/, "")}…`;
}
