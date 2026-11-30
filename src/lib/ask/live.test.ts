import { describe, expect, it } from "vitest";
import { idleLive, isBusy, liveReducer, type LiveAction, type LiveState } from "./live";

const run = (...actions: LiveAction[]): LiveState => actions.reduce(liveReducer, idleLive);
const source = (n: number) => ({ n, passageId: `p${n}`, title: "Doc", page: 1, quote: "q" });

describe("liveReducer", () => {
  it("starts searching as soon as a question is sent", () => {
    const s = run({ type: "begin", question: "What is X?" });
    expect(s).toMatchObject({ phase: "searching", question: "What is X?" });
    expect(isBusy(s)).toBe(true);
  });

  it("builds the answer from deltas and keeps sources ordered without duplicates", () => {
    const s = run(
      { type: "begin", question: "q" },
      { type: "accepted", userMessageId: "u", assistantMessageId: "a" },
      { type: "delta", text: "Hello " },
      { type: "cite", source: source(2) },
      { type: "cite", source: source(1) },
      { type: "cite", source: source(1) },
      { type: "delta", text: "world" },
    );
    expect(s.text).toBe("Hello world");
    expect(s.phase).toBe("streaming");
    expect(s.sources.map((x) => x.n)).toEqual([1, 2]);
    expect(s).toMatchObject({ userMessageId: "u", assistantId: "a" });
  });

  it("moves to finishing on done and failed on error, keeping what was written", () => {
    const base: LiveAction[] = [{ type: "begin", question: "q" }, { type: "accepted", userMessageId: "u", assistantMessageId: "a" }, { type: "delta", text: "Part" }];
    expect(run(...base, { type: "done", status: "complete" }).phase).toBe("finishing");
    const failed = run(...base, { type: "error", message: "Nope" });
    expect(failed).toMatchObject({ phase: "failed", notice: "Nope", text: "Part" });
    expect(isBusy(failed)).toBe(false);
  });

  it("a stop with text waits for the saved copy, a stop with nothing clears", () => {
    const head: LiveAction[] = [{ type: "begin", question: "q" }, { type: "accepted", userMessageId: "u", assistantMessageId: "a" }];
    expect(run(...head, { type: "delta", text: "Some" }, { type: "stopped" }).phase).toBe("finishing");
    expect(run(...head, { type: "stopped" })).toEqual(idleLive);
    expect(run({ type: "begin", question: "q" }, { type: "stopped" })).toEqual(idleLive);
  });

  it("begin discards the previous turn entirely", () => {
    const s = run({ type: "begin", question: "a" }, { type: "delta", text: "old" }, { type: "begin", question: "b", retryOf: "u9" });
    expect(s).toEqual({ ...idleLive, phase: "searching", question: "b", retryOf: "u9" });
  });
});
