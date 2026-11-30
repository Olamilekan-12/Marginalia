import { sentenceContaining, splitIntoPassages } from "./passages";

const para = (n: number, word = "evidence") => `${Array.from({ length: n }, (_, i) => `${word}${i}`).join(" ")}.`;

describe("splitIntoPassages", () => {
  it("returns nothing for empty or whitespace-only input", () => {
    expect(splitIntoPassages("")).toEqual([]);
    expect(splitIntoPassages("  \n\n \f \n ")).toEqual([]);
  });

  it("keeps ordinals contiguous from zero and pages 1-based", () => {
    const out = splitIntoPassages("First page text.\fSecond page text.\fThird.");
    expect(out.map((p) => p.ordinal)).toEqual([0, 1, 2]);
    expect(out.map((p) => p.page)).toEqual([1, 2, 3]);
  });

  it("never lets a passage span a page break, so citations stay exact", () => {
    const out = splitIntoPassages("Alpha short.\fBeta short.");
    expect(out).toHaveLength(2);
    expect(out[0].body).not.toContain("Beta");
  });

  it("counts a blank page without losing the numbering of the next one", () => {
    const out = splitIntoPassages("One.\f\fThree.");
    expect(out.map((p) => p.page)).toEqual([1, 3]);
  });

  it("merges short paragraphs up to the target and starts a new passage beyond it", () => {
    const text = [para(40), para(40), para(40), para(40)].join("\n\n");
    const out = splitIntoPassages(text, { target: 600 });
    expect(out.length).toBeGreaterThan(1);
    for (const p of out.slice(0, -1)) expect(p.body.length).toBeLessThanOrEqual(600);
    expect(out.map((p) => p.body).join("\n\n")).toBe(text.replace(/\n\n/g, "\n\n"));
  });

  it("splits a long paragraph at sentence boundaries", () => {
    const sentence = "The treatment effect was stable across every subgroup we examined in the cohort.";
    const long = Array.from({ length: 30 }, () => sentence).join(" ");
    const out = splitIntoPassages(long, { target: 500 });
    expect(out.length).toBeGreaterThan(3);
    for (const p of out) {
      expect(p.body.length).toBeLessThanOrEqual(500);
      expect(p.body.endsWith(".")).toBe(true);
    }
  });

  it("enforces the hard maximum even for a single sentence with no breaks", () => {
    const wall = Array.from({ length: 2000 }, (_, i) => `w${i}`).join(" ");
    const out = splitIntoPassages(wall, { target: 800, hardMax: 1000 });
    for (const p of out) expect(p.body.length).toBeLessThanOrEqual(1000);
    // No word is cut in half: re-joining reproduces the original words in order.
    expect(out.map((p) => p.body).join(" ").split(/\s+/)).toEqual(wall.split(" "));
  });

  it("survives a single token longer than the limit without looping forever", () => {
    const out = splitIntoPassages("x".repeat(9000), { target: 800, hardMax: 1000 });
    expect(out.length).toBeGreaterThanOrEqual(9);
    for (const p of out) expect(p.body.length).toBeLessThanOrEqual(1000);
  });

  it("normalises line wraps and CRLF from PDF extraction", () => {
    const out = splitIntoPassages("The trial enrolled\r\n  412 patients  across\nsix sites.");
    expect(out[0].body).toBe("The trial enrolled 412 patients across six sites.");
  });

  it("keeps non-ASCII text intact", () => {
    const out = splitIntoPassages("Résumé of café results: naïve estimates were 3.5 μg.");
    expect(out[0].body).toContain("naïve");
    expect(out[0].body).toContain("μg");
  });

  it("never produces a passage the database would reject (1 to 4000 characters)", () => {
    const text = Array.from({ length: 40 }, (_, i) => para(25 + i * 7)).join("\n\n");
    for (const p of splitIntoPassages(text)) {
      expect(p.body.length).toBeGreaterThanOrEqual(1);
      expect(p.body.length).toBeLessThanOrEqual(4000);
    }
  });
});

describe("sentenceContaining", () => {
  const body = "Patients were randomised in blocks. No additional benefit was observed above 40 mg daily. Adverse events rose at 60 mg.";
  it("returns the whole sentence, verbatim", () => {
    expect(sentenceContaining(body, "benefit")).toBe("No additional benefit was observed above 40 mg daily.");
    expect(body).toContain(sentenceContaining(body, "benefit")!);
  });
  it("does not glue a heading line onto the sentence beneath it", () => {
    const withHeading = "Results: safety\n\nAdverse events were reported by 58 percent of participants at 60 mg.";
    expect(sentenceContaining(withHeading, "58 percent")).toBe("Adverse events were reported by 58 percent of participants at 60 mg.");
  });
  it("is case-insensitive and returns null when absent", () => {
    expect(sentenceContaining(body, "ADVERSE")).toBe("Adverse events rose at 60 mg.");
    expect(sentenceContaining(body, "placebo")).toBeNull();
  });
});
