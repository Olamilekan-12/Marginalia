import { deriveTitle, expandQuery, toSearchQuery } from "@/lib/model/language";
import { composeAnswer, type Composition, type Hit, type Source, type Variant } from "@/lib/model/compose";
import type { ModelEvent } from "@/lib/model/stream";
import { markersIn } from "@/lib/thread/segments";
import type { AskEvent } from "./protocol";

import { HOURLY_LIMIT, MAX_QUESTION } from "./limits";

export { HOURLY_LIMIT, MAX_QUESTION };
export const DEFAULT_TITLE = "Untitled conversation";
const STALE_MS = 90_000;

export type AskInput = { conversationId: string; question: string; retryOf?: string; /** Write a brief and a detailed answer side by side, for the reader to choose between. */ compare?: boolean };
export type NewAssistant = { variant: Variant | null; kept: boolean };
export type CitationRow = { message_id: string; passage_id: string; n: number; quote: string };

/** Everything the lifecycle needs from the outside world. Real database in production, plain arrays in tests. */
export type AskDb = {
  countRecentPrompts(sinceIso: string): Promise<number>;
  getConversation(id: string): Promise<{ id: string; title: string } | null>;
  findStreaming(conversationId: string): Promise<{ id: string; created_at: string }[]>;
  recentQuestions(conversationId: string, limit: number): Promise<string[]>;
  insertUserMessage(conversationId: string, content: string): Promise<{ id: string }>;
  getUserMessage(id: string, conversationId: string): Promise<{ id: string; content: string } | null>;
  deleteReplies(userMessageId: string): Promise<void>;
  insertAssistant(conversationId: string, replyTo: string, meta: NewAssistant): Promise<{ id: string }>;
  deleteMessage(id: string): Promise<void>;
  updateAssistant(id: string, patch: { content?: string; status?: "streaming" | "complete" | "stopped" | "failed" }): Promise<void>;
  insertCitations(rows: CitationRow[]): Promise<void>;
  setTitle(conversationId: string, title: string): Promise<void>;
  search(query: string): Promise<Hit[]>;
  countDocuments(): Promise<number>;
};
export type ModelFn = (c: Composition, signal: AbortSignal) => AsyncIterable<ModelEvent>;
export type AskDeps = { db: AskDb; model: ModelFn; now?: () => number; flushEveryMs?: number };

/**
 * One question, start to finish. It saves the question, streams an answer, and always leaves the
 * database in an honest state: complete, stopped (the reader pressed stop), or failed, with whatever
 * was written kept. It never throws; problems are reported as events, because a stream that dies
 * with an exception tells the reader nothing.
 */
export async function runAsk(input: AskInput, deps: AskDeps, emitRaw: (e: AskEvent) => void, signal: AbortSignal): Promise<void> {
  const { db, model, now = Date.now, flushEveryMs = 700 } = deps;
  // The reader may have gone away. Writing to a closed stream must not stop us saving the answer.
  const emit = (e: AskEvent) => {
    try {
      emitRaw(e);
    } catch {}
  };
  const refuse = (message: string) => emit({ type: "error", message });

  const asked = input.question.trim();
  if (!input.retryOf && (!asked || asked.length > MAX_QUESTION)) return refuse(!asked ? "Write a question first." : `Keep the question under ${MAX_QUESTION} characters.`);
  if ((await db.countRecentPrompts(new Date(now() - 3_600_000).toISOString())) >= HOURLY_LIMIT) return refuse("That is a lot of questions for one hour. Take a short break and try again.");

  const conversation = await db.getConversation(input.conversationId);
  if (!conversation) return refuse("That conversation no longer exists.");

  // One answer at a time per conversation. A "streaming" row that is old means a crash, so it is cleaned up.
  const writing = await db.findStreaming(input.conversationId);
  for (const stale of writing.filter((m) => now() - Date.parse(m.created_at) >= STALE_MS)) await db.updateAssistant(stale.id, { status: "failed" });
  if (writing.some((m) => now() - Date.parse(m.created_at) < STALE_MS)) return refuse("An answer is already being written in this conversation.");

  let userMessageId: string;
  let question: string;
  if (input.retryOf) {
    const existing = await db.getUserMessage(input.retryOf, input.conversationId);
    if (!existing) return refuse("That question no longer exists.");
    userMessageId = existing.id;
    question = existing.content;
    await db.deleteReplies(existing.id);
  } else {
    question = asked;
    userMessageId = (await db.insertUserMessage(input.conversationId, question)).id;
  }

  if (conversation.title === DEFAULT_TITLE) {
    const title = deriveTitle(question);
    await db.setTitle(input.conversationId, title);
    emit({ type: "title", title });
  }

  emit({ type: "accepted", userMessageId });
  emit({ type: "searching" });

  let compositions: Composition[];
  let variants: Variant[];
  try {
    const earlier = (await db.recentQuestions(input.conversationId, 4)).filter((q) => q !== question);
    const terms = expandQuery(question, earlier);
    const [hits, documents] = await Promise.all([terms.length ? db.search(toSearchQuery(terms)) : Promise.resolve([]), db.countDocuments()]);
    const thorough = composeAnswer(question, terms, hits, "thorough", { documents });
    // Two answers to "nothing found" would be the same refusal twice, so there is nothing to compare.
    variants = input.compare && !thorough.refused ? ["concise", "thorough"] : ["thorough"];
    compositions = variants.map((v) => (v === "thorough" ? thorough : composeAnswer(question, terms, hits, v, { documents })));
  } catch {
    return refuse("The library could not be searched. Your question is saved, so you can ask again.");
  }

  // When comparing, both answers wait unkept until the reader picks one.
  const comparing = variants.length === 2;
  const assistants: { id: string }[] = [];
  for (const variant of variants) assistants.push(await db.insertAssistant(input.conversationId, userMessageId, { variant: comparing ? variant : null, kept: !comparing }));
  emit({ type: "writing", assistantMessageIds: assistants.map((a) => a.id) });

  async function writeAnswer(lane: number): Promise<void> {
    const tag = comparing ? { lane } : {};
    const assistant = assistants[lane];
    let text = "";
    const cites = new Map<number, Source>();
    let status: "complete" | "stopped" | "failed" = "complete";
    try {
      let lastFlush = now();
      for await (const event of model(compositions[lane], signal)) {
        if (event.type === "text") {
          text += event.text;
          emit({ type: "delta", text: event.text, ...tag });
          // Save progress as we go, so a crash loses seconds of text, not the whole answer.
          if (now() - lastFlush >= flushEveryMs) {
            await db.updateAssistant(assistant.id, { content: text });
            lastFlush = now();
          }
        } else {
          cites.set(event.source.n, event.source);
          emit({ type: "cite", source: event.source, ...tag });
        }
      }
      if (signal.aborted) status = "stopped";
    } catch {
      status = "failed";
    }

    if (status === "stopped" && !text.trim()) {
      // Stopped before a single word: an empty answer would only be clutter. The question stays, ready to ask again.
      await db.deleteMessage(assistant.id);
      emit({ type: "done", status: "stopped", ...tag });
      return;
    }

    if (status !== "failed") {
      const used = new Set(markersIn(text));
      const rows = [...cites.values()].filter((s) => used.has(s.n)).map((s) => ({ message_id: assistant.id, passage_id: s.passageId, n: s.n, quote: s.quote }));
      if (rows.length) await db.insertCitations(rows);
    }
    await db.updateAssistant(assistant.id, { content: text, status });

    if (status === "failed") emit({ type: "error", message: "The answer could not be finished. What was written has been kept.", ...tag });
    else emit({ type: "done", status, ...tag });
  }

  await Promise.all(assistants.map((_, lane) => writeAnswer(lane)));
}
