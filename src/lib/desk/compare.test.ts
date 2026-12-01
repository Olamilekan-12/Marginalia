import { describe, expect, it } from "vitest";
import { groupComparisons } from "./compare";
import type { ThreadMessage } from "./queries";

const answer = (id: string, replyTo: string | null, variant: ThreadMessage["variant"], at = "2026-01-01T00:00:00Z"): ThreadMessage => ({ id, role: "assistant", content: id, status: "complete", created_at: at, reply_to: replyTo, variant, sources: [] });

describe("groupComparisons", () => {
  it("pairs answers by question and always puts the brief one first", () => {
    const out = groupComparisons([answer("d1", "q1", "thorough"), answer("b1", "q1", "concise"), answer("d2", "q2", "thorough", "2026-01-02T00:00:00Z"), answer("b2", "q2", "concise", "2026-01-02T00:00:01Z")]);
    expect(out.map((c) => [c.questionId, c.answers.map((a) => a.id)])).toEqual([
      ["q1", ["b1", "d1"]],
      ["q2", ["b2", "d2"]],
    ]);
  });

  it("keeps a lone answer as a comparison of one, so it can still be kept or discarded", () => {
    expect(groupComparisons([answer("d1", "q1", "thorough")])).toEqual([{ questionId: "q1", answers: [expect.objectContaining({ id: "d1" })] }]);
  });

  it("ignores answers that belong to no question, and user messages", () => {
    const user: ThreadMessage = { ...answer("u", "q1", null), role: "user" };
    expect(groupComparisons([answer("orphan", null, "concise"), user])).toEqual([]);
    expect(groupComparisons([])).toEqual([]);
  });

  it("does not mutate its input", () => {
    const input = [answer("d", "q", "thorough"), answer("b", "q", "concise")];
    groupComparisons(input);
    expect(input.map((a) => a.id)).toEqual(["d", "b"]);
  });
});
