import { describe, expect, it } from "vitest";
import { idleLive, isBusy, liveReducer, writtenLength, type LiveAction, type LiveState } from "./live";

const run = (...actions: LiveAction[]): LiveState => actions.reduce(liveReducer, idleLive);
const source = (n: number) => ({ n, passageId: `p${n}`, title: "Doc", page: 1, quote: "q" });
const single: LiveAction[] = [{ type: "begin", question: "q" }, { type: "accepted", userMessageId: "u" }, { type: "writing", assistantMessageIds: ["a"] }];
const pair: LiveAction[] = [{ type: "begin", question: "q", compare: true }, { type: "accepted", userMessageId: "u" }, { type: "writing", assistantMessageIds: ["a", "b"] }];

describe("liveReducer: one answer", () => {
  it("starts searching as soon as a question is sent", () => {
    const s = run({ type: "begin", question: "What is X?" });
    expect(s).toMatchObject({ phase: "searching", question: "What is X?", lanes: [] });
    expect(isBusy(s)).toBe(true);
  });

  it("builds the answer from deltas and keeps sources ordered without duplicates", () => {
    const s = run(...single, { type: "delta", text: "Hello " }, { type: "cite", source: source(2) }, { type: "cite", source: source(1) }, { type: "cite", source: source(1) }, { type: "delta", text: "world" });
    expect(s.lanes).toHaveLength(1);
    expect(s.lanes[0].text).toBe("Hello world");
    expect(s.phase).toBe("streaming");
    expect(s.lanes[0].sources.map((x) => x.n)).toEqual([1, 2]);
    expect(s).toMatchObject({ userMessageId: "u", assistantIds: ["a"] });
    expect(s.lanes[0].variant).toBeNull();
    expect(writtenLength(s)).toBe(11);
  });

  it("moves to finishing on done and failed on error, keeping what was written", () => {
    expect(run(...single, { type: "delta", text: "Part" }, { type: "done", status: "complete" }).phase).toBe("finishing");
    const failed = run(...single, { type: "delta", text: "Part" }, { type: "error", message: "Nope" });
    expect(failed).toMatchObject({ phase: "failed", notice: "Nope" });
    expect(failed.lanes[0]).toMatchObject({ text: "Part", status: "failed" });
    expect(isBusy(failed)).toBe(false);
  });

  it("a stop with text waits for the saved copy, a stop with nothing clears", () => {
    expect(run(...single, { type: "delta", text: "Some" }, { type: "stopped" }).phase).toBe("finishing");
    expect(run(...single, { type: "stopped" })).toEqual(idleLive);
    expect(run({ type: "begin", question: "q" }, { type: "stopped" })).toEqual(idleLive);
  });

  it("begin discards the previous turn entirely", () => {
    const s = run({ type: "begin", question: "a" }, { type: "begin", question: "b", retryOf: "u9" });
    expect(s).toEqual({ ...idleLive, phase: "searching", question: "b", retryOf: "u9" });
  });

  it("a stream that closes before the ending marks the answer failed instead of leaving it busy", () => {
    const s = run(...single, { type: "delta", text: "Cut off" }, { type: "closed" });
    expect(s.phase).toBe("failed");
    expect(s.notice).toMatch(/connection dropped/);
    expect(run({ type: "begin", question: "q" }, { type: "closed" }).phase).toBe("failed");
  });

  it("closing after a clean ending changes nothing", () => {
    const done = run(...single, { type: "delta", text: "x" }, { type: "done", status: "complete" });
    expect(liveReducer(done, { type: "closed" })).toBe(done);
  });
});

describe("liveReducer: comparing", () => {
  it("writes two lanes at once, brief first, each with its own text and sources", () => {
    const s = run(...pair, { type: "delta", text: "Short", lane: 0 }, { type: "delta", text: "Long answer", lane: 1 }, { type: "cite", source: source(1), lane: 1 }, { type: "delta", text: " more", lane: 0 });
    expect(s.lanes.map((l) => l.variant)).toEqual(["concise", "thorough"]);
    expect(s.lanes.map((l) => l.text)).toEqual(["Short more", "Long answer"]);
    expect(s.lanes.map((l) => l.sources.length)).toEqual([0, 1]);
    expect(s.assistantIds).toEqual(["a", "b"]);
  });

  it("is finished only when both lanes are", () => {
    const first = run(...pair, { type: "delta", text: "a", lane: 0 }, { type: "done", status: "complete", lane: 0 });
    expect(first.phase).toBe("streaming");
    const both = liveReducer(first, { type: "done", status: "complete", lane: 1 });
    expect(both.phase).toBe("finishing");
  });

  it("one lane failing leaves the other to finish, and the turn is not failed", () => {
    const s = run(...pair, { type: "error", message: "Lane broke", lane: 0 }, { type: "delta", text: "Fine", lane: 1 }, { type: "done", status: "complete", lane: 1 });
    expect(s.phase).toBe("finishing");
    expect(s.lanes.map((l) => l.status)).toEqual(["failed", "complete"]);
  });

  it("both lanes failing is a failed turn", () => {
    const s = run(...pair, { type: "error", message: "a", lane: 0 }, { type: "error", message: "b", lane: 1 });
    expect(s.phase).toBe("failed");
  });

  it("falls back to one lane when the server wrote only one answer (nothing to compare)", () => {
    const s = run({ type: "begin", question: "q", compare: true }, { type: "accepted", userMessageId: "u" }, { type: "writing", assistantMessageIds: ["a"] });
    expect(s.compare).toBe(true);
    expect(s.lanes).toHaveLength(1);
    expect(s.lanes[0].variant).toBeNull();
  });

  it("a stop keeps whichever lanes have text", () => {
    const s = run(...pair, { type: "delta", text: "Some", lane: 1 }, { type: "stopped" });
    expect(s.phase).toBe("finishing");
    expect(s.lanes.map((l) => l.status)).toEqual(["stopped", "stopped"]);
  });

  it("a dropped stream marks only the unfinished lane failed", () => {
    const s = run(...pair, { type: "delta", text: "x", lane: 0 }, { type: "done", status: "complete", lane: 0 }, { type: "delta", text: "y", lane: 1 }, { type: "closed" });
    expect(s.lanes.map((l) => l.status)).toEqual(["complete", "failed"]);
    expect(s.phase).toBe("finishing");
  });
});
