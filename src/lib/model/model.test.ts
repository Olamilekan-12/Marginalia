// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { splitIntoPassages } from "@/lib/ingest/passages";
import { bestSentence, rankHits, deriveTitle, expandQuery, keywords, lowerFirst, relevance, stem, toSearchQuery } from "./language";
import { composeAnswer, type Hit } from "./compose";
import { chunkText, humanPace, noPace, streamComposition, type ModelEvent } from "./stream";

/** Real passages from the demo documents, shaped like search results. */
function hitsFrom(file: string, title: string, docId: string): Hit[] {
  const text = readFileSync(join(__dirname, "../../../scripts/fixtures", file), "utf8");
  return splitIntoPassages(text).map((p, i) => ({ passage_id: `${docId}-p${i}`, document_id: docId, document_title: title, page: p.page, body: p.body, rank: 1 }));
}
const trial = hitsFrom("trial-report.txt", "Veldrin phase III trial report", "trial");
const sleep = hitsFrom("sleep-memory-review.txt", "Sleep and memory review", "sleep");
const ranked = (hits: Hit[], terms: string[]) => hits.map((h) => ({ ...h, rank: relevance(h.body, terms) })).filter((h) => h.rank > 0);

describe("keywords", () => {
  it("drops filler, short words and duplicates, keeping meaningful terms in order", () => {
    expect(keywords("Did the phase III trial change the dosing guidance for Veldrin?")).toEqual(["phase", "iii", "trial", "change", "dosing", "guidance", "veldrin"]);
    expect(keywords("What about the trial, the TRIAL, and trials?")).toEqual(["trial", "trials"]);
  });
  it("treats question-frame verbs like find and show as filler, not topics", () => {
    expect(keywords("What did the trial find about doses of Veldrin?")).toEqual(["trial", "doses", "veldrin"]);
  });
  it("keeps numbers and hyphenated words, and survives an empty question", () => {
    // "above" is a stop word on purpose, so "above 40 mg" searches on the number that matters.
    expect(keywords("effect above 40 mg of slow-wave sleep")).toEqual(["effect", "40", "slow-wave", "sleep"]);
    expect(keywords("")).toEqual([]);
    expect(keywords("the of and")).toEqual([]);
  });
});

describe("expandQuery and toSearchQuery", () => {
  it("leaves a substantial question alone", () => {
    expect(expandQuery("How does slow-wave sleep help memory?", ["unrelated earlier question about heat"])).toEqual(keywords("How does slow-wave sleep help memory?"));
  });
  it("borrows the subject of earlier questions for a short follow-up", () => {
    const out = expandQuery("And what about spindles?", ["Which sleep stage matters most for remembering facts?"]);
    expect(out[0]).toBe("spindles");
    expect(out).toContain("sleep");
    expect(out.length).toBeLessThanOrEqual(6);
  });
  it("joins terms with 'or' for the search, capped at eight", () => {
    expect(toSearchQuery(["a1b", "c2d"])).toBe("a1b or c2d");
    expect(toSearchQuery(Array.from({ length: 12 }, (_, i) => `t${i}`)).split(" or ")).toHaveLength(8);
  });
});

describe("stem and relevance", () => {
  it("matches related word forms", () => {
    expect(stem("dosing")).toBe(stem("doses"));
    expect(stem("dose")).toBe(stem("doses"));
    expect(stem("trials")).toBe(stem("trial"));
    expect(stem("recommended")).toBe(stem("recommend"));
    expect(stem("is")).toBe("is");
  });
  it("counts distinct terms a sentence touches", () => {
    expect(relevance("The trial found no benefit above 40 mg daily.", ["trial", "benefit", "placebo"])).toBe(2);
    expect(relevance("Unrelated sentence entirely.", ["trial"])).toBe(0);
  });
});

describe("lowerFirst", () => {
  it("lowercases ordinary openers but protects proper nouns and acronyms", () => {
    expect(lowerFirst("The trial found nothing.")).toBe("the trial found nothing.");
    expect(lowerFirst("No additional benefit was seen.")).toBe("no additional benefit was seen.");
    expect(lowerFirst("Veldrin reduced migraine days.")).toBe("Veldrin reduced migraine days.");
    expect(lowerFirst("REM sleep matters.")).toBe("REM sleep matters.");
    expect(lowerFirst("Compared with placebo, both doses helped.")).toBe("compared with placebo, both doses helped.");
    expect(lowerFirst("40 mg was the ceiling.")).toBe("40 mg was the ceiling.");
  });
});

describe("stem", () => {
  it("brings one word's forms together", () => {
    const forms = ["dose", "doses", "dosing", "dosed"].map(stem);
    expect(new Set(forms).size).toBe(1);
    expect(stem("trials")).toBe(stem("trial"));
    expect(stem("randomised")).toBe(stem("randomise"));
  });

  it("keeps unrelated words apart", () => {
    expect(stem("sleep")).not.toBe(stem("slept"));
    expect(stem("trial")).not.toBe(stem("trail"));
  });
});

describe("lowerFirst hyphenated compounds", () => {
  it("lowercases ordinary compounds but not names or acronyms", () => {
    expect(lowerFirst("Slow-wave sleep is deep.")).toBe("slow-wave sleep is deep.");
    expect(lowerFirst("REM sleep matters.")).toBe("REM sleep matters.");
    expect(lowerFirst("Veldrin-9 was tested.")).toBe("Veldrin-9 was tested.");
  });
});

describe("bestSentence", () => {
  it("never treats a heading or label as a claim", () => {
    const body = "Sleep and Memory Consolidation: A Review\n\nSleep strengthens memory by replaying the day's learning during slow-wave sleep.";
    expect(bestSentence(body, ["sleep", "memory"])?.sentence).toBe("Sleep strengthens memory by replaying the day's learning during slow-wave sleep.");
    expect(bestSentence("Sleep and Memory Consolidation: A Review", ["sleep", "memory"])).toBeNull();
  });

  const body = "Patients were randomised in blocks of six. No additional benefit was observed above 40 mg daily. Adverse events rose at 60 mg.";
  it("picks the sentence touching the most terms", () => {
    expect(bestSentence(body, ["benefit", "40", "daily"])?.sentence).toBe("No additional benefit was observed above 40 mg daily.");
  });
  it("skips sentences already used and returns null when nothing touches the terms", () => {
    expect(bestSentence(body, ["benefit"], new Set(["No additional benefit was observed above 40 mg daily."]))).toBeNull();
    expect(bestSentence(body, ["quasar"])).toBeNull();
  });
});

describe("deriveTitle", () => {
  it("keeps a short question as is", () => expect(deriveTitle("  What  did the trial find? ")).toBe("What did the trial find?"));
  it("cuts a long one at a word boundary with an ellipsis, never mid-word", () => {
    const question = "Could you summarise everything the authors say about long term follow up data and older adults please";
    const t = deriveTitle(question, 50);
    const body = t.slice(0, -1);
    expect(t.length).toBeLessThanOrEqual(51);
    expect(t.endsWith("…")).toBe(true);
    expect(question.startsWith(body)).toBe(true);
    // The cut falls on a word boundary: the next character in the original is a space.
    expect(question[body.length]).toBe(" ");
  });
  it("falls back for an empty question", () => expect(deriveTitle("   ")).toBe("Untitled conversation"));
});

describe("composeAnswer: grounded in real passages", () => {
  const q = "What did the trial find about doses above 40 mg?";
  const terms = keywords(q);
  const hits = ranked(trial, terms);

  it("writes a cited answer where every quote is verbatim from its own passage", () => {
    const c = composeAnswer(q, terms, hits, "thorough");
    expect(c.refused).toBe(false);
    expect(c.sources.length).toBeGreaterThanOrEqual(2);
    for (const s of c.sources) {
      const passage = hits.find((h) => h.passage_id === s.passageId)!;
      expect(passage.body).toContain(s.quote);
      expect(s.title).toBe("Veldrin phase III trial report");
    }
  });

  it("numbers markers from 1 with no gaps, and every marker in the text has a source", () => {
    const c = composeAnswer(q, terms, hits, "thorough");
    const used = [...new Set([...c.text.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1])))];
    expect(used).toEqual(c.sources.map((s) => s.n));
    expect(used).toEqual(used.map((_, i) => i + 1));
  });

  it("formats the thorough variant as markdown with a list, and concise as plain prose", () => {
    expect(composeAnswer(q, terms, hits, "thorough").text).toMatch(/^- /m);
    const concise = composeAnswer(q, terms, hits, "concise");
    expect(concise.text).not.toMatch(/^- /m);
    expect(concise.sources.length).toBeLessThanOrEqual(2);
  });

  it("never cites the same sentence twice", () => {
    const quotes = composeAnswer(q, terms, hits, "thorough").sources.map((s) => s.quote);
    expect(new Set(quotes).size).toBe(quotes.length);
  });

  it("uses a different lead for a repeat source from the same document", () => {
    expect(composeAnswer(q, terms, hits, "thorough").text).toContain("The same document adds that");
  });

  it("is deterministic: the same question and passages give the same answer", () => {
    expect(composeAnswer(q, terms, hits, "thorough").text).toBe(composeAnswer(q, terms, hits, "thorough").text);
  });

  it("works across documents, citing each by its own title", () => {
    const q2 = "slow-wave sleep and memory consolidation";
    const t2 = keywords(q2);
    const c = composeAnswer(q2, t2, ranked([...trial, ...sleep], t2), "thorough");
    expect(c.sources.every((s) => s.title === "Sleep and memory review")).toBe(true);
  });
});

describe("composeAnswer: honest refusals", () => {
  it("says it cannot find anything instead of guessing, with no citations", () => {
    const terms = keywords("What is the capital of Mongolia?");
    const c = composeAnswer("What is the capital of Mongolia?", terms, ranked(trial, terms), "thorough", { documents: 3 });
    expect(c.refused).toBe(true);
    expect(c.sources).toEqual([]);
    expect(c.text).toMatch(/could not find/i);
    expect(c.text).not.toMatch(/\[\d+\]/);
  });
  it("points out an empty library differently", () => {
    expect(composeAnswer("anything", ["anything"], [], "thorough", { documents: 0 }).text).toMatch(/library is empty/i);
  });
  it("refuses when passages exist but none of their sentences touch the question", () => {
    const stray: Hit[] = [{ passage_id: "x", document_id: "d", document_title: "T", page: 1, body: "Completely unrelated words appear in this lonely sentence here.", rank: 5 }];
    expect(composeAnswer("dosing", ["dosing"], stray, "thorough", { documents: 1 }).refused).toBe(true);
  });
});

describe("chunkText", () => {
  it("is lossless for any input and any chunking", () => {
    for (const text of ["", "one", "  leading and   multiple   spaces ", "Line one.\n\nLine two [1].", "- a\n- b\n"]) {
      expect(chunkText(text).join("")).toBe(text);
    }
    let seed = 1;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const t = "The quick brown fox jumps over the lazy dog, and then rests. Again [2].";
    expect(chunkText(t, rnd).join("")).toBe(t);
  });
  it("never splits a citation marker", () => {
    for (const chunk of chunkText("Claim one [1], claim two [2]. And [3] more.")) {
      expect(chunk.includes("[") === chunk.includes("]")).toBe(true);
    }
  });
});

describe("streamComposition", () => {
  const comp = composeAnswer("dose", ["dose", "benefit", "trial"], ranked(trial, ["dose", "benefit", "trial", "above"]), "thorough");
  const collect = async (opts: Parameters<typeof streamComposition>[1]) => {
    const out: ModelEvent[] = [];
    for await (const e of streamComposition(comp, opts)) out.push(e);
    return out;
  };

  it("streams exactly the composed text, with no thinking delay or pacing in tests", async () => {
    const events = await collect({ pace: noPace, thinkMs: 0 });
    expect(events.filter((e) => e.type === "text").map((e) => (e as { text: string }).text).join("")).toBe(comp.text);
  });

  it("announces each source once, right after the chunk that contains its marker", async () => {
    const events = await collect({ pace: noPace, thinkMs: 0 });
    const cites = events.filter((e) => e.type === "cite").map((e) => (e as { source: { n: number } }).source.n);
    expect(cites).toEqual(comp.sources.map((s) => s.n));
    let written = "";
    for (const e of events) {
      if (e.type === "text") written += e.text;
      else expect(written).toContain(`[${e.source.n}]`);
    }
  });

  it("stops cleanly on abort, having written only a prefix of the text", async () => {
    const ctl = new AbortController();
    const out: string[] = [];
    for await (const e of streamComposition(comp, { pace: noPace, thinkMs: 0, signal: ctl.signal })) {
      if (e.type === "text") out.push(e.text);
      if (out.length === 3) ctl.abort();
    }
    const written = out.join("");
    expect(comp.text.startsWith(written)).toBe(true);
    expect(written.length).toBeLessThan(comp.text.length);
  });

  it("writes nothing at all if aborted before it starts", async () => {
    const ctl = new AbortController();
    ctl.abort();
    expect(await collect({ pace: noPace, thinkMs: 0, signal: ctl.signal })).toEqual([]);
  });

  it("paces like a person: a longer pause after sentences than after plain words", () => {
    const pace = humanPace(() => 0.5);
    expect(pace("end. ")).toBeGreaterThan(pace("word "));
    expect(pace("a, ")).toBeGreaterThan(pace("word "));
  });
});

describe("rankHits", () => {
  const hit = (id: string, body: string, rank: number) => ({ id, body, rank });

  it("prefers the passage with the rare, decisive term over one that repeats a common word", () => {
    const hits = [
      hit("sleep-a", "Sleep supports memory. Sleep stages differ and sleep matters.", 0.9),
      hit("sleep-b", "Slow-wave sleep is deep sleep.", 0.8),
      hit("sleep-c", "REM sleep supports emotional memory.", 0.7),
      hit("magnesium", "Magnesium may improve sleep onset.", 0.2),
    ];
    expect(rankHits(hits, ["magnesium", "help", "sleep"])[0].id).toBe("magnesium");
  });

  it("drops a passage that only matches an incidental word of the question", () => {
    const hits = [
      hit("trial-1", "Veldrin doses of 20 mg and 40 mg were compared.", 0.5),
      hit("trial-2", "The Veldrin dose was taken once daily.", 0.4),
      hit("trial-3", "No dose above 40 mg of Veldrin added benefit.", 0.3),
      hit("sleep", "Most laboratory studies test memory over a single night.", 0.9),
    ];
    const ranked = rankHits(hits, ["dose", "veldrin", "tested"]).map((h) => h.id);
    expect(ranked).not.toContain("sleep");
    expect(ranked).toHaveLength(3);
  });

  it("falls back to everything when no passage clears the bar", () => {
    const hits = [hit("a", "Alpha only.", 0.5), hit("b", "Beta only.", 0.4)];
    expect(rankHits(hits, ["alpha", "beta", "gamma"]).map((h) => h.id)).toEqual(["a", "b"]);
  });

  it("keeps the database order when passages cover the terms equally", () => {
    const hits = [hit("low", "Sleep matters.", 0.1), hit("high", "Sleep matters too.", 0.9)];
    expect(rankHits(hits, ["sleep"]).map((h) => h.id)).toEqual(["high", "low"]);
  });

  it("does not change its input and copes with nothing to rank", () => {
    const hits = [hit("a", "x", 1)];
    expect(rankHits(hits, ["x"])).toEqual(hits);
    expect(rankHits([], ["x"])).toEqual([]);
    expect(rankHits([hit("a", "x", 1), hit("b", "y", 2)], [])[0].id).toBe("a");
  });
});

describe("answering from real documents", () => {
  const heat = hitsFrom("urban-heat-brief.txt", "Urban heat adaptation: policy brief", "heat");
  const everything = [...trial, ...sleep, ...heat];
  // What the "or" search returns: every passage that touches any term. The database's own rank is deliberately
  // unhelpful here (passages from the document the question is NOT about come first), as it was in real use.
  const searched = (question: string, about: string) => {
    const terms = expandQuery(question, []);
    return { terms, hits: everything.map((h) => ({ ...h, rank: (h.document_id === about ? 0.1 : 1) * (relevance(h.body, terms) || 0) })).filter((h) => h.rank > 0) };
  };

  it("answers a dosing question from the trial report alone, using several passages", () => {
    const { terms, hits } = searched("What dose of Veldrin was tested?", "trial");
    const out = composeAnswer("What dose of Veldrin was tested?", terms, hits);
    expect(out.refused).toBe(false);
    expect(out.sources.length).toBeGreaterThanOrEqual(2);
    expect(out.sources.every((s) => s.title.startsWith("Veldrin"))).toBe(true);
  });

  it("does not cite an unrelated document because it shares an everyday word", () => {
    const { terms, hits } = searched("What was tested in the sleep review about memory?", "sleep");
    const out = composeAnswer("x", terms, hits);
    expect(out.sources.every((s) => s.title.startsWith("Sleep"))).toBe(true);
  });
});
