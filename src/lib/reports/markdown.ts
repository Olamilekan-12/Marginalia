import type { ReportBody } from "./schema";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The report as plain Markdown, for download or copying. Citation markers stay as [n] and the sources are listed at the end. */
export function toMarkdown(title: string, body: ReportBody, madeOn?: string): string {
  const { summary } = body;
  const lines: string[] = [`# ${title}`, ""];
  const facts = [plural(summary.questions, "question"), plural(summary.sources, "source"), `${plural(summary.documents, "document")}`];
  lines.push(`_${facts.join(", ")}${madeOn ? `. Made on ${madeOn}` : ""}._`, "");

  if (summary.findings.length) {
    lines.push("## Key findings", "", ...summary.findings.map((f) => `- ${f}`), "");
  }
  body.sections.forEach((s, i) => {
    lines.push(`## ${i + 1}. ${s.question}`, "", s.answer.trim(), "");
    if (s.status === "stopped") lines.push("_This answer was stopped before it finished._", "");
  });
  if (summary.omitted > 0) lines.push(`_${plural(summary.omitted, "later question")} left out to keep the report to a readable length._`, "");

  if (body.sources.length) {
    lines.push("## Sources", "");
    for (const s of body.sources) lines.push(`${s.n}. **${s.title}**${s.page !== null ? `, page ${s.page}` : ""}: "${s.quote}"`);
    lines.push("");
  }
  return lines.join("\n");
}

/** A safe file name for a download: letters and digits joined by dashes, never empty. */
export function reportFilename(title: string): string {
  const base = title.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  return `${base || "report"}.md`;
}

/** "1 December 2026". Pinned to UTC so the server and the browser always print the same day. */
export function reportDate(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" }).format(new Date(iso));
}
