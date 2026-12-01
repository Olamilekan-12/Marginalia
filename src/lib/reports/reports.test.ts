import { describe, expect, it } from "vitest";
import type { ThreadMessage } from "@/lib/desk/queries";
import { buildReport, keyFinding, MAX_SECTIONS, renumber } from "./build";
import { reportDate, reportFilename, toMarkdown } from "./markdown";
import { reportBodySchema } from "./schema";

const src = (n: number, title = "Trial report", page = 1, quote = `Quote ${n}`) => ({ n, title, page, quote });
let id = 0;
const q = (content: string): ThreadMessage => ({ id: `u${++id}`, role: "user", content, status: "complete", created_at: "", reply_to: null, variant: null, sources: [] });
const a = (content: string, sources: ReturnType<typeof src>[] = [], status = "complete"): ThreadMessage => ({ id: `a${++id}`, role: "assistant", content, status, created_at: "", reply_to: null, variant: null, sources });

describe("renumber", () => {
  it("rewrites markers to the report's numbers", () => {
    expect(renumber("First [1]. Second [2].", new Map([[1, 5], [2, 6]]))).toBe("First [5]. Second [6].");
  });

  it("drops a marker with no source and does not leave a stray space", () => {
    expect(renumber("Backed [1] and unbacked [9].", new Map([[1, 3]]))).toBe("Backed [3] and unbacked.");
  });

  it("does not renumber twice (1 to 2 then 2 to 3 would chain)", () => {
    expect(renumber("A [1] B [2]", new Map([[1, 2], [2, 3]]))).toBe("A [2] B [3]");
  });
});

describe("keyFinding", () => {
  it("lifts the claim out of a detailed answer, without the introducing words or markers", () => {
    const text = "2 passages speak to this.\n\n- According to **Trial report**, doses of 20 mg and 40 mg reduced migraine days [1].\n- The same document adds that no benefit was seen above 40 mg [2].";
    expect(keyFinding(text)).toBe("Doses of 20 mg and 40 mg reduced migraine days.");
  });

  it("lifts it out of a brief prose answer", () => {
    expect(keyFinding("**Trial report** notes that the trial ran for 12 weeks [1]. The same document adds that it was blinded [2].")).toBe("The trial ran for 12 weeks.");
  });

  it("is null for a refusal, since nothing was found to report", () => {
    expect(keyFinding("I could not find anything in your documents that answers that.")).toBeNull();
  });

  it("shortens a very long claim at a word boundary", () => {
    const out = keyFinding(`${"word ".repeat(80)}[1].`)!;
    expect(out.length).toBeLessThanOrEqual(224);
    expect(out.endsWith("...")).toBe(true);
  });
});

describe("buildReport", () => {
  it("makes a section per answered question and numbers sources once across the report", () => {
    const report = buildReport({
      messages: [
        q("What dose?"),
        a("- According to **Trial report**, 40 mg worked [1].\n- The same document adds that 60 mg did not [2].", [src(1, "Trial report", 2, "40 mg worked"), src(2, "Trial report", 5, "60 mg did not")]),
        q("And safety?"),
        // [1] here is a different passage from the earlier [1], and [2] is the same passage as the earlier [1]
        a("- **Trial report** notes that events were mild [1].\n- The same document adds that 40 mg worked [2].", [src(1, "Trial report", 6, "events were mild"), src(2, "Trial report", 2, "40 mg worked")]),
      ],
    })!;
    expect(report.sources.map((s) => [s.n, s.quote])).toEqual([[1, "40 mg worked"], [2, "60 mg did not"], [3, "events were mild"]]);
    expect(report.sections[1].answer).toContain("events were mild [3]");
    expect(report.sections[1].answer).toContain("40 mg worked [1]");
    expect(report.summary).toMatchObject({ questions: 2, sources: 3, documents: 1, omitted: 0 });
    expect(report.summary.findings).toHaveLength(2);
  });

  it("counts documents, not passages", () => {
    const report = buildReport({ messages: [q("x"), a("Claim [1] and claim [2].", [src(1, "A", 1, "one"), src(2, "B", 1, "two")])] })!;
    expect(report.summary.documents).toBe(2);
  });

  it("skips unanswered questions, failed answers and empty ones; keeps a stopped one", () => {
    const report = buildReport({
      messages: [q("unanswered"), q("failed"), a("half", [], "failed"), q("empty"), a("   "), q("stopped"), a("Partial [1].", [src(1)], "stopped"), q("last, no reply")],
    })!;
    expect(report.sections.map((s) => [s.question, s.status])).toEqual([["stopped", "stopped"]]);
  });

  it("is null when there is nothing to report", () => {
    expect(buildReport({ messages: [] })).toBeNull();
    expect(buildReport({ messages: [q("only a question")] })).toBeNull();
  });

  it("holds a limited number of sections and says how many were left out", () => {
    const messages = Array.from({ length: MAX_SECTIONS + 3 }, (_, i) => [q(`Q${i}`), a(`Answer ${i} [1].`, [src(1, "T", 1, `quote ${i}`)])]).flat();
    const report = buildReport({ messages })!;
    expect(report.sections).toHaveLength(MAX_SECTIONS);
    expect(report.summary.omitted).toBe(3);
    expect(Math.max(...report.sources.map((s) => s.n))).toBeLessThan(100);
  });

  it("produces a body that passes its own schema", () => {
    const report = buildReport({ messages: [q("x"), a("Claim [1].", [src(1)])] })!;
    expect(reportBodySchema.safeParse(report).success).toBe(true);
  });
});

describe("toMarkdown", () => {
  const body = buildReport({ messages: [q("What dose?"), a("- According to **Trial report**, 40 mg worked [1].", [src(1, "Trial report", 2, "40 mg worked")])] })!;

  it("lays out the title, findings, questions and sources", () => {
    const md = toMarkdown("Veldrin dosing", body, "1 December 2026");
    expect(md).toContain("# Veldrin dosing");
    expect(md).toContain("_1 question, 1 source, 1 document. Made on 1 December 2026._");
    expect(md).toContain("## Key findings\n\n- 40 mg worked.");
    expect(md).toContain("## 1. What dose?");
    expect(md).toContain('1. **Trial report**, page 2: "40 mg worked"');
  });

  it("flags a stopped answer and mentions omitted questions", () => {
    const md = toMarkdown("T", { ...body, summary: { ...body.summary, omitted: 2 }, sections: [{ ...body.sections[0], status: "stopped" }] });
    expect(md).toContain("_This answer was stopped before it finished._");
    expect(md).toContain("2 later questions left out");
  });

  it("never uses an em dash, whatever the content", () => {
    expect(toMarkdown("Title", body)).not.toContain(String.fromCharCode(0x2014));
  });
});

describe("reportDate", () => {
  it("prints the same calendar day wherever it runs", () => {
    expect(reportDate("2026-12-01T23:59:00Z")).toBe("1 December 2026");
    expect(reportDate("2026-12-02T00:01:00Z")).toBe("2 December 2026");
  });
});

describe("reportFilename and schema", () => {
  it("makes a safe file name", () => {
    expect(reportFilename("Veldrin: dosing & safety?")).toBe("veldrin-dosing-safety.md");
    expect(reportFilename("???")).toBe("report.md");
    expect(reportFilename("Résumé of the trial")).toBe("resume-of-the-trial.md");
  });

  it("rejects a body someone made up", () => {
    expect(reportBodySchema.safeParse({ version: 2 }).success).toBe(false);
    expect(reportBodySchema.safeParse({ version: 1, summary: {}, sections: [], sources: [] }).success).toBe(false);
    expect(reportBodySchema.safeParse("a string").success).toBe(false);
  });
});
