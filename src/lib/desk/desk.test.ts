import { when } from "@/lib/when";
import { markersIn, segmentAnswer } from "@/lib/thread/segments";
import { shelve, sortConversations, titleSchema, type ConversationRow } from "./conversations";

const row = (id: string, o: Partial<ConversationRow> = {}): ConversationRow => ({ id, title: `T ${id}`, pinned: false, created_at: "2026-11-01T00:00:00Z", last_message_at: "2026-11-01T00:00:00Z", ...o });

describe("sortConversations", () => {
  it("puts pinned first, then newest activity, then id as a stable tiebreak", () => {
    const rows = [row("c", { last_message_at: "2026-11-03T00:00:00Z" }), row("a", { last_message_at: "2026-11-01T00:00:00Z", pinned: true }), row("b", { last_message_at: "2026-11-03T00:00:00Z" })];
    expect(sortConversations(rows).map((r) => r.id)).toEqual(["a", "b", "c"]);
  });
  it("does not mutate its input", () => {
    const rows = [row("b"), row("a")];
    sortConversations(rows);
    expect(rows.map((r) => r.id)).toEqual(["b", "a"]);
  });
});

describe("shelve", () => {
  const rows = [row("1", { title: "Heat adaptation: what works fastest?", pinned: true }), row("2", { title: "How does sleep help memory?" }), row("3", { title: "Dosing guidance for the trial" })];
  it("splits into pinned and recent", () => {
    const s = shelve(rows, "");
    expect(s.pinned.map((r) => r.id)).toEqual(["1"]);
    expect(s.recent.map((r) => r.id)).toEqual(["2", "3"]);
  });
  it("matches case-insensitively and requires every word, in any order", () => {
    expect(shelve(rows, "SLEEP memory").recent.map((r) => r.id)).toEqual(["2"]);
    expect(shelve(rows, "memory sleep").recent.map((r) => r.id)).toEqual(["2"]);
    expect(shelve(rows, "sleep dosing").recent).toEqual([]);
  });
  it("ignores extra whitespace and treats regex characters literally", () => {
    expect(shelve(rows, "  heat   works ").pinned.map((r) => r.id)).toEqual(["1"]);
    expect(shelve(rows, ".*").recent).toEqual([]);
    expect(shelve(rows, "(").pinned).toEqual([]);
  });
});

describe("titleSchema", () => {
  it("trims, and rejects empty or over-long titles", () => {
    expect(titleSchema.parse("  Notes  ")).toBe("Notes");
    expect(titleSchema.safeParse("   ").success).toBe(false);
    expect(titleSchema.safeParse("x".repeat(121)).success).toBe(false);
    expect(titleSchema.safeParse("x".repeat(120)).success).toBe(true);
  });
});

describe("when", () => {
  const now = Date.parse("2026-11-30T12:00:00Z");
  const at = (ms: number) => new Date(now - ms).toISOString();
  it.each([
    [10_000, "just now"],
    [5 * 60_000, "5 min ago"],
    [3 * 3_600_000, "3 h ago"],
    [30 * 3_600_000, "yesterday"],
    [3 * 86_400_000, "3 days ago"],
    [20 * 86_400_000, "Nov 10"],
  ])("%i ms ago reads %s", (ms, label) => {
    expect(when(at(ms), now)).toBe(label);
  });
});

describe("segmentAnswer", () => {
  const join = (p: ReturnType<typeof segmentAnswer>) => p.map((x) => x.text).join("");
  it("highlights the clause a marker supports and leaves earlier sentences alone", () => {
    const text = "No. The trial found no benefit above 40 mg daily [1], and the higher dose brought more adverse events [2].";
    const p = segmentAnswer(text);
    expect(p.filter((x) => x.kind === "claim")).toEqual([
      { kind: "claim", text: "The trial found no benefit above 40 mg daily", n: 1 },
      { kind: "claim", text: "the higher dose brought more adverse events", n: 2 },
    ]);
  });
  it("is lossless apart from the markers and the space before them", () => {
    const text = "Slow-wave sleep is linked to memory [1]. Spindles matter too [2].";
    expect(join(segmentAnswer(text)).replace(/\s+/g, " ")).toBe(text.replace(/ ?\[\d+\]/g, "").replace(/\s+/g, " "));
  });
  it("keeps a connective like 'and' out of the highlight", () => {
    const p = segmentAnswer("First part [1], and the second part [2].");
    expect((p.filter((x) => x.kind === "claim")[1] as { text: string }).text).toBe("the second part");
  });
  it("shares a number across claims and returns text for an answer with no markers", () => {
    expect(segmentAnswer("A [1]. B [1].").filter((x) => x.kind === "claim").map((x) => (x as { n: number }).n)).toEqual([1, 1]);
    expect(segmentAnswer("Nothing sourced here.")).toEqual([{ kind: "text", text: "Nothing sourced here." }]);
    expect(segmentAnswer("")).toEqual([]);
  });
  it("leaves a half-typed marker as plain text, which is what streaming needs", () => {
    const p = segmentAnswer("The effect was small [1");
    expect(p).toEqual([{ kind: "text", text: "The effect was small [1" }]);
  });
  it("treats a marker placed after the full stop as citing that sentence", () => {
    expect(segmentAnswer("It held. [1]").filter((x) => x.kind === "claim")).toEqual([{ kind: "claim", text: "It held.", n: 1 }]);
  });
  it("still produces a marker when there is nothing before it to highlight", () => {
    expect(segmentAnswer("[1] stands alone").find((x) => x.kind === "claim")).toEqual({ kind: "claim", text: "", n: 1 });
  });
  it("ignores things that merely look like markers", () => {
    expect(segmentAnswer("Array[abc] and [] and [123] stay text.").every((x) => x.kind === "text")).toBe(true);
  });
});

describe("markersIn", () => {
  it("lists distinct numbers in order of first appearance", () => {
    expect(markersIn("a [2] b [1] c [2] d [10]")).toEqual([2, 1, 10]);
    expect(markersIn("none")).toEqual([]);
  });
});
