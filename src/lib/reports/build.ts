import type { Thread } from "@/lib/desk/queries";
import type { ReportBody } from "./schema";

/** Four sources an answer at most, and the citation marker reader allows two digits, so 24 sections stays under 100. */
export const MAX_SECTIONS = 24;
const MAX_FINDINGS = 6;

/**
 * Every answer numbers its own sources from 1, so two answers both say [1] and mean different passages.
 * In a report the numbering is shared, so each marker is rewritten to the report's number, and a marker
 * with no source behind it is removed rather than left pointing at the wrong place.
 */
export function renumber(answer: string, map: ReadonlyMap<number, number>): string {
  return answer.replace(/(\s?)\[(\d{1,2})\]/g, (_, space: string, digits: string) => {
    const n = map.get(Number(digits));
    return n === undefined ? "" : `${space}[${n}]`;
  });
}

// How the writer introduces a source ("According to **Title**, ..."). It is wording, not the finding.
const LEADS = [/^(?:According to|On page \d+ of|In) \*\*[^*]+\*\*, /, /^\*\*[^*]+\*\* notes that /, /^The same document adds that /];

/** The first sentence of an answer that carries a citation, tidied into a standalone finding. Null for a refusal. */
export function keyFinding(answer: string): string | null {
  const pieces = answer.split(/\n+|(?<=[.!?\]])\s+(?=[A-Z*\-])/).map((p) => p.trim().replace(/^[-*]\s+/, ""));
  const claim = pieces.find((p) => /\[\d{1,2}\]/.test(p));
  if (!claim) return null;
  let text = claim;
  for (const lead of LEADS) text = text.replace(lead, "");
  text = text.replace(/\s?\[\d{1,2}\]/g, "").replace(/\*\*/g, "").replace(/\s+([.,;:])/g, "$1").trim();
  if (!text) return null;
  text = text[0].toUpperCase() + text.slice(1);
  if (text.length > 220) text = `${text.slice(0, text.lastIndexOf(" ", 217))}...`;
  return /[.!?]$/.test(text) ? text : `${text}.`;
}

/**
 * Turn a conversation into a report: each question with the answer the reader kept, citations renumbered
 * so they are unique across the whole report, and the sources listed once each. Null when there is
 * nothing to report yet. Answers that never finished or were not kept are left out.
 */
export function buildReport(thread: Pick<Thread, "messages">): ReportBody | null {
  const sections: ReportBody["sections"] = [];
  const sources: ReportBody["sources"] = [];
  const numberOf = new Map<string, number>();
  let omitted = 0;

  thread.messages.forEach((question, i) => {
    const answer = thread.messages[i + 1];
    if (question.role !== "user" || answer?.role !== "assistant") return;
    if (!answer.content.trim() || (answer.status !== "complete" && answer.status !== "stopped")) return;
    if (sections.length >= MAX_SECTIONS) {
      omitted++;
      return;
    }
    const local = new Map<number, number>();
    for (const s of answer.sources) {
      const key = `${s.title}\u0000${s.page ?? ""}\u0000${s.quote}`;
      let n = numberOf.get(key);
      if (n === undefined) {
        n = sources.length + 1;
        numberOf.set(key, n);
        sources.push({ n, title: s.title, page: s.page, quote: s.quote });
      }
      local.set(s.n, n);
    }
    sections.push({ question: question.content, answer: renumber(answer.content, local), status: answer.status });
  });

  if (!sections.length) return null;
  const findings = sections.map((s) => keyFinding(s.answer)).filter((f): f is string => f !== null).slice(0, MAX_FINDINGS);
  return {
    version: 1,
    summary: { questions: sections.length, sources: sources.length, documents: new Set(sources.map((s) => s.title)).size, findings, omitted },
    sections,
    sources,
  };
}
