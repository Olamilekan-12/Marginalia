// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { splitIntoPassages } from "@/lib/ingest/passages";
import { relevance } from "@/lib/model/language";
import type { Hit } from "@/lib/model/compose";
import { noPace, streamComposition, type ModelEvent } from "@/lib/model/stream";
import { DEFAULT_TITLE, HOURLY_LIMIT, MAX_QUESTION, runAsk, type AskDb, type AskDeps, type CitationRow, type ModelFn } from "./orchestrate";
import type { AskEvent } from "./protocol";

const fixture = readFileSync(join(__dirname, "../../../scripts/fixtures/trial-report.txt"), "utf8");
const passages = splitIntoPassages(fixture);
const searchable = (query: string): Hit[] => {
  const terms = query.split(" or ");
  return passages.map((p, i) => ({ passage_id: `p${i}`, document_id: "d1", document_title: "Veldrin phase III trial report", page: p.page, body: p.body, rank: relevance(p.body, terms) })).filter((h) => h.rank > 0);
};

type Row = { id: string; conversation_id: string; role: "user" | "assistant"; content: string; status: string; reply_to: string | null; created_at: string; variant?: string | null; kept?: boolean };

/** An in-memory stand-in for the database, with spies on the calls the tests care about. */
function world(opts: { title?: string; conversation?: boolean; prompts?: number; documents?: number; rows?: Row[] } = {}) {
  const rows: Row[] = [...(opts.rows ?? [])];
  const citations: CitationRow[] = [];
  let title = opts.title ?? DEFAULT_TITLE;
  let seq = 0;
  const searches: string[] = [];
  const updates: { id: string; patch: { content?: string; status?: string } }[] = [];
  const db: AskDb = {
    countRecentPrompts: async () => opts.prompts ?? 0,
    getConversation: async (id) => (opts.conversation === false ? null : { id, title }),
    findStreaming: async (cid) => rows.filter((r) => r.conversation_id === cid && r.status === "streaming").map((r) => ({ id: r.id, created_at: r.created_at })),
    recentQuestions: async (cid, n) => rows.filter((r) => r.conversation_id === cid && r.role === "user").slice(-n).reverse().map((r) => r.content),
    insertUserMessage: async (cid, content) => {
      const id = `u${++seq}`;
      rows.push({ id, conversation_id: cid, role: "user", content, status: "complete", reply_to: null, created_at: new Date(1_000_000).toISOString() });
      return { id };
    },
    getUserMessage: async (id, cid) => rows.find((r) => r.id === id && r.conversation_id === cid && r.role === "user") ?? null,
    deleteReplies: async (uid) => void rows.splice(0, rows.length, ...rows.filter((r) => r.reply_to !== uid)),
    insertAssistant: async (cid, replyTo, meta) => {
      const id = `a${++seq}`;
      rows.push({ id, conversation_id: cid, role: "assistant", content: "", status: "streaming", reply_to: replyTo, created_at: new Date(1_000_000).toISOString(), variant: meta.variant, kept: meta.kept });
      return { id };
    },
    deleteMessage: async (id) => void rows.splice(0, rows.length, ...rows.filter((r) => r.id !== id)),
    updateAssistant: async (id, patch) => {
      updates.push({ id, patch });
      const r = rows.find((x) => x.id === id);
      if (r) Object.assign(r, patch);
    },
    insertCitations: async (rs) => void citations.push(...rs),
    setTitle: async (_c, t) => void (title = t),
    search: async (q) => (searches.push(q), searchable(q)),
    countDocuments: async () => opts.documents ?? 1,
  };
  return { db, rows, citations, searches, updates, title: () => title };
}

const realModel: ModelFn = (c, signal) => streamComposition(c, { pace: noPace, thinkMs: 0, signal });
async function ask(w: ReturnType<typeof world>, input: Parameters<typeof runAsk>[0], extra: Partial<AskDeps> & { signal?: AbortSignal; emit?: (e: AskEvent) => void } = {}) {
  const events: AskEvent[] = [];
  await runAsk(input, { db: w.db, model: extra.model ?? realModel, now: extra.now ?? (() => 1_000_000), flushEveryMs: extra.flushEveryMs }, extra.emit ?? ((e) => events.push(e)), extra.signal ?? new AbortController().signal);
  return events;
}
const types = (events: AskEvent[]) => events.map((e) => e.type);
const Q = "What did the trial find about doses above 40 mg?";

describe("runAsk: the happy path", () => {
  it("saves the question, streams the answer, cites it, and finishes complete", async () => {
    const w = world();
    const events = await ask(w, { conversationId: "c1", question: Q });
    const order = types(events);
    expect(order.slice(0, 3)).toEqual(["title", "accepted", "searching"]);
    expect(order.at(-1)).toBe("done");
    expect(events.at(-1)).toEqual({ type: "done", status: "complete" });

    const reply = w.rows.find((r) => r.role === "assistant")!;
    expect(reply.status).toBe("complete");
    expect(reply.content).toBe(events.filter((e) => e.type === "delta").map((e) => (e as { text: string }).text).join(""));
    expect(w.rows.find((r) => r.role === "user")!.content).toBe(Q);
    expect(reply.reply_to).toBe(w.rows.find((r) => r.role === "user")!.id);
  });

  it("stores a citation only for markers that really appear, each quote verbatim from its passage", async () => {
    const w = world();
    await ask(w, { conversationId: "c1", question: Q });
    const reply = w.rows.find((r) => r.role === "assistant")!;
    expect(w.citations.length).toBeGreaterThan(0);
    for (const c of w.citations) {
      expect(reply.content).toContain(`[${c.n}]`);
      expect(c.message_id).toBe(reply.id);
      const body = passages[Number(c.passage_id.slice(1))].body;
      expect(body).toContain(c.quote);
    }
  });

  it("titles an untitled conversation from the first question, and leaves a titled one alone", async () => {
    const fresh = world();
    const events = await ask(fresh, { conversationId: "c1", question: Q });
    expect(fresh.title()).toBe(Q);
    expect(events.find((e) => e.type === "title")).toEqual({ type: "title", title: Q });

    const named = world({ title: "My own title" });
    const events2 = await ask(named, { conversationId: "c1", question: Q });
    expect(named.title()).toBe("My own title");
    expect(types(events2)).not.toContain("title");
  });

  it("searches with the words of the question joined by 'or'", async () => {
    const w = world();
    await ask(w, { conversationId: "c1", question: Q });
    expect(w.searches).toHaveLength(1);
    expect(w.searches[0]).toContain(" or ");
    expect(w.searches[0]).toContain("trial");
  });

  it("borrows the subject of an earlier question for a short follow-up", async () => {
    const earlier: Row = { id: "u0", conversation_id: "c1", role: "user", content: "How did the Veldrin trial report adverse events?", status: "complete", reply_to: null, created_at: new Date(0).toISOString() };
    const w = world({ title: "Titled", rows: [earlier] });
    await ask(w, { conversationId: "c1", question: "And at 60 mg?" });
    expect(w.searches[0]).toContain("trial");
    expect(w.searches[0]).toContain("adverse");
  });

  it("answers honestly when the documents say nothing, with no citations", async () => {
    const w = world();
    const events = await ask(w, { conversationId: "c1", question: "What is the capital of Mongolia?" });
    const reply = w.rows.find((r) => r.role === "assistant")!;
    expect(reply.content).toMatch(/could not find/i);
    expect(w.citations).toEqual([]);
    expect(events.at(-1)).toEqual({ type: "done", status: "complete" });
  });

  it("saves progress while streaming, not only at the end", async () => {
    const w = world();
    await ask(w, { conversationId: "c1", question: Q }, { flushEveryMs: 0 });
    const progress = w.updates.filter((u) => u.patch.content !== undefined && u.patch.status === undefined).map((u) => u.patch.content!.length);
    expect(progress.length).toBeGreaterThan(3);
    expect(progress).toEqual([...progress].sort((a, b) => a - b));
  });
});

describe("runAsk: stopping", () => {
  function abortingModel(afterChunks: number, controller: AbortController): ModelFn {
    return async function* (c, signal) {
      let n = 0;
      for await (const e of streamComposition(c, { pace: noPace, thinkMs: 0, signal })) {
        yield e;
        if (e.type === "text" && ++n === afterChunks) controller.abort();
      }
    };
  }

  it("keeps exactly what was written as a stopped answer, with citations for the markers it contains", async () => {
    const w = world();
    const ctl = new AbortController();
    const events = await ask(w, { conversationId: "c1", question: Q }, { model: abortingModel(40, ctl), signal: ctl.signal });
    const reply = w.rows.find((r) => r.role === "assistant")!;
    const written = events.filter((e) => e.type === "delta").map((e) => (e as { text: string }).text).join("");

    expect(reply.status).toBe("stopped");
    expect(reply.content).toBe(written);
    expect(events.at(-1)).toEqual({ type: "done", status: "stopped" });
    const markers = [...reply.content.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1]));
    expect(w.citations.map((c) => c.n).sort()).toEqual([...new Set(markers)].sort());
  });

  it("removes an empty answer when stopped before the first word, but keeps the question", async () => {
    const w = world();
    const ctl = new AbortController();
    ctl.abort();
    const events = await ask(w, { conversationId: "c1", question: Q }, { signal: ctl.signal });
    expect(w.rows.some((r) => r.role === "assistant")).toBe(false);
    expect(w.rows.some((r) => r.role === "user")).toBe(true);
    expect(events.at(-1)).toEqual({ type: "done", status: "stopped" });
  });
});

describe("runAsk: failing", () => {
  const failingModel: ModelFn = async function* (c) {
    let n = 0;
    for await (const e of streamComposition(c, { pace: noPace, thinkMs: 0 })) {
      yield e;
      if (e.type === "text" && ++n === 5) throw new Error("model fell over");
    }
  };

  it("keeps the partial answer as failed, reports an error, and never emits done", async () => {
    const w = world();
    const events = await ask(w, { conversationId: "c1", question: Q }, { model: failingModel });
    const reply = w.rows.find((r) => r.role === "assistant")!;
    expect(reply.status).toBe("failed");
    expect(reply.content.length).toBeGreaterThan(0);
    expect(types(events)).toContain("error");
    expect(types(events)).not.toContain("done");
    expect(w.citations).toEqual([]);
  });

  it("does not leak the underlying error message to the reader", async () => {
    const events = await ask(world(), { conversationId: "c1", question: Q }, { model: failingModel });
    expect(JSON.stringify(events)).not.toContain("fell over");
  });

  it("still saves the answer when the reader has already gone (emit throws)", async () => {
    const w = world();
    await ask(w, { conversationId: "c1", question: Q }, {
      emit: () => {
        throw new Error("stream closed");
      },
    });
    const reply = w.rows.find((r) => r.role === "assistant")!;
    expect(reply.status).toBe("complete");
    expect(reply.content.length).toBeGreaterThan(20);
  });
});

describe("runAsk: refusing to start", () => {
  const untouched = (w: ReturnType<typeof world>) => expect(w.rows).toEqual([]);

  it.each([
    ["an empty question", "   ", /write a question/i],
    ["an over-long question", "x".repeat(MAX_QUESTION + 1), /under 2000/],
  ])("rejects %s without writing anything", async (_n, question, message) => {
    const w = world();
    const events = await ask(w, { conversationId: "c1", question });
    expect(events).toEqual([{ type: "error", message: expect.stringMatching(message) }]);
    untouched(w);
  });

  it("rate-limits a reader who has asked too many questions this hour", async () => {
    const w = world({ prompts: HOURLY_LIMIT });
    const events = await ask(w, { conversationId: "c1", question: Q });
    expect(events[0]).toMatchObject({ type: "error", message: expect.stringMatching(/hour/) });
    untouched(w);
  });

  it("reports a conversation that does not exist", async () => {
    const w = world({ conversation: false });
    expect((await ask(w, { conversationId: "gone", question: Q }))[0]).toMatchObject({ type: "error", message: expect.stringMatching(/no longer exists/) });
    untouched(w);
  });

  it("allows one answer at a time per conversation", async () => {
    const live: Row = { id: "a0", conversation_id: "c1", role: "assistant", content: "so far", status: "streaming", reply_to: "u0", created_at: new Date(1_000_000 - 5_000).toISOString() };
    const w = world({ rows: [live] });
    const events = await ask(w, { conversationId: "c1", question: Q });
    expect(events[0]).toMatchObject({ type: "error", message: expect.stringMatching(/already being written/) });
    expect(w.rows).toHaveLength(1);
  });

  it("treats an old 'streaming' answer as a crash: marks it failed and carries on", async () => {
    const stale: Row = { id: "a0", conversation_id: "c1", role: "assistant", content: "half", status: "streaming", reply_to: "u0", created_at: new Date(1_000_000 - 5 * 60_000).toISOString() };
    const w = world({ rows: [stale] });
    const events = await ask(w, { conversationId: "c1", question: Q });
    expect(w.rows.find((r) => r.id === "a0")!.status).toBe("failed");
    expect(events.at(-1)).toEqual({ type: "done", status: "complete" });
  });
});

describe("runAsk: retrying and regenerating", () => {
  const seeded = (): Row[] => [
    { id: "u0", conversation_id: "c1", role: "user", content: Q, status: "complete", reply_to: null, created_at: new Date(0).toISOString() },
    { id: "a0", conversation_id: "c1", role: "assistant", content: "A failed attempt", status: "failed", reply_to: "u0", created_at: new Date(1).toISOString() },
  ];

  it("reuses the saved question, replaces the old reply, and does not add a second copy of the question", async () => {
    const w = world({ title: "Titled", rows: seeded() });
    const events = await ask(w, { conversationId: "c1", question: "ignored on retry", retryOf: "u0" });
    expect(w.rows.filter((r) => r.role === "user")).toHaveLength(1);
    const replies = w.rows.filter((r) => r.role === "assistant");
    expect(replies).toHaveLength(1);
    expect(replies[0].id).not.toBe("a0");
    expect(replies[0].reply_to).toBe("u0");
    expect(replies[0].status).toBe("complete");
    expect(events.find((e) => e.type === "accepted")).toMatchObject({ userMessageId: "u0" });
  });

  it("refuses a retry of a question that is not in this conversation", async () => {
    const w = world({ rows: seeded() });
    const events = await ask(w, { conversationId: "c2", question: "x", retryOf: "u0" });
    expect(events[0]).toMatchObject({ type: "error", message: expect.stringMatching(/no longer exists/) });
    expect(w.rows).toHaveLength(2);
  });

  it("a retry needs no question text of its own", async () => {
    const w = world({ title: "Titled", rows: seeded() });
    const events = await ask(w, { conversationId: "c1", question: "", retryOf: "u0" });
    expect(events.at(-1)).toEqual({ type: "done", status: "complete" });
  });
});

describe("runAsk: model events", () => {
  it("passes sources through as they are announced", async () => {
    const events = await ask(world(), { conversationId: "c1", question: Q });
    const cites = events.filter((e): e is Extract<AskEvent, { type: "cite" }> => e.type === "cite");
    expect(cites.length).toBeGreaterThan(0);
    const firstCite = events.findIndex((e) => e.type === "cite");
    const written = events.slice(0, firstCite).filter((e) => e.type === "delta").map((e) => (e as { text: string }).text).join("");
    expect(written).toContain(`[${cites[0].source.n}]`);
  });

  it("ignores a source the model announced but never wrote a marker for", async () => {
    const odd: ModelFn = async function* () {
      yield { type: "text", text: "A claim with no marker." } as ModelEvent;
      yield { type: "cite", source: { n: 1, passageId: "p0", title: "T", page: 1, quote: "unused" } } as ModelEvent;
    };
    const w = world();
    await ask(w, { conversationId: "c1", question: Q }, { model: odd });
    expect(w.citations).toEqual([]);
  });
});

describe("runAsk: comparing two answers", () => {
  const assistants = (w: ReturnType<typeof world>) => w.rows.filter((r) => r.role === "assistant");

  it("writes a brief and a detailed answer to one question, both held back until the reader chooses", async () => {
    const w = world();
    const events = await ask(w, { conversationId: "c1", question: Q, compare: true });
    const [brief, detailed] = assistants(w);
    expect(assistants(w)).toHaveLength(2);
    expect(brief).toMatchObject({ variant: "concise", kept: false, status: "complete" });
    expect(detailed).toMatchObject({ variant: "thorough", kept: false, status: "complete" });
    expect(brief.reply_to).toBe(detailed.reply_to);
    expect(detailed.content).toContain("\n- ");
    expect(brief.content).not.toContain("\n- ");
    expect(brief.content.length).toBeLessThan(detailed.content.length);
    expect(events.find((e) => e.type === "writing")).toEqual({ type: "writing", assistantMessageIds: [brief.id, detailed.id] });
    expect(events.filter((e) => e.type === "done")).toEqual([
      { type: "done", status: "complete", lane: 0 },
      { type: "done", status: "complete", lane: 1 },
    ]);
  });

  it("cites each answer against its own message", async () => {
    const w = world();
    await ask(w, { conversationId: "c1", question: Q, compare: true });
    const [brief, detailed] = assistants(w);
    const ids = new Set(w.citations.map((c) => c.message_id));
    expect(ids).toEqual(new Set([brief.id, detailed.id]));
    expect(w.citations.filter((c) => c.message_id === brief.id).length).toBeLessThan(w.citations.filter((c) => c.message_id === detailed.id).length);
  });

  it("really writes both at once: the two lanes' words arrive interleaved", async () => {
    const w = world();
    const slow: ModelFn = async function* (c, signal) {
      for await (const e of streamComposition(c, { pace: noPace, thinkMs: 0, signal })) {
        await new Promise((r) => setTimeout(r, 1));
        yield e;
      }
    };
    const events = await ask(w, { conversationId: "c1", question: Q, compare: true }, { model: slow });
    const lanes = events.filter((e) => e.type === "delta").map((e) => (e as { lane: number }).lane);
    const firstOfLane1 = lanes.indexOf(1);
    const lastOfLane0 = lanes.lastIndexOf(0);
    expect(firstOfLane1).toBeGreaterThanOrEqual(0);
    expect(firstOfLane1).toBeLessThan(lastOfLane0);
  });

  it("an ordinary question leaves no variant behind and keeps the answer at once", async () => {
    const w = world();
    const events = await ask(w, { conversationId: "c1", question: Q });
    expect(assistants(w)).toHaveLength(1);
    expect(assistants(w)[0]).toMatchObject({ variant: null, kept: true });
    expect(events.every((e) => !("lane" in e))).toBe(true);
  });

  it("does not compare when nothing was found: one honest refusal, kept", async () => {
    const w = world();
    const events = await ask(w, { conversationId: "c1", question: "What is the capital of Mongolia?", compare: true });
    expect(assistants(w)).toHaveLength(1);
    expect(assistants(w)[0]).toMatchObject({ variant: null, kept: true });
    expect(events.find((e) => e.type === "writing")).toMatchObject({ assistantMessageIds: [assistants(w)[0].id] });
    expect(events.every((e) => !("lane" in e))).toBe(true);
  });

  it("when one answer fails the other still finishes, and the failed one keeps what it wrote", async () => {
    const w = world();
    const flaky: ModelFn = (c, signal) =>
      c.text.includes("\n- ")
        ? streamComposition(c, { pace: noPace, thinkMs: 0, signal })
        : (async function* () {
            yield { type: "text", text: "Half an ans" } as ModelEvent;
            throw new Error("model fell over");
          })();
    const events = await ask(w, { conversationId: "c1", question: Q, compare: true }, { model: flaky });
    const [brief, detailed] = assistants(w);
    expect(brief).toMatchObject({ status: "failed", content: "Half an ans" });
    expect(detailed.status).toBe("complete");
    expect(events.filter((e) => e.type === "error")).toEqual([{ type: "error", message: expect.not.stringMatching(/fell over/), lane: 0 }]);
    expect(events.filter((e) => e.type === "done")).toEqual([{ type: "done", status: "complete", lane: 1 }]);
  });

  it("stopping keeps each answer's partial text as stopped, and drops a lane that never wrote", async () => {
    const w = world();
    const control = new AbortController();
    const model: ModelFn = (c, signal) =>
      c.text.includes("\n- ")
        ? (async function* () {
            yield { type: "text", text: "Detailed start " } as ModelEvent;
            control.abort();
          })()
        : (async function* () {
            await new Promise((r) => setTimeout(r, 5));
            if (signal.aborted) return;
            yield { type: "text", text: "never" } as ModelEvent;
          })();
    await ask(w, { conversationId: "c1", question: Q, compare: true }, { model, signal: control.signal });
    expect(assistants(w)).toHaveLength(1);
    expect(assistants(w)[0]).toMatchObject({ variant: "thorough", status: "stopped", content: "Detailed start " });
  });

  it("asking again with compare replaces every earlier reply, kept or not, with a fresh pair", async () => {
    const w = world();
    await ask(w, { conversationId: "c1", question: Q });
    const userId = w.rows.find((r) => r.role === "user")!.id;
    await ask(w, { conversationId: "c1", question: "", retryOf: userId, compare: true });
    expect(w.rows.filter((r) => r.role === "user")).toHaveLength(1);
    expect(assistants(w).map((r) => r.variant)).toEqual(["concise", "thorough"]);
  });
});
