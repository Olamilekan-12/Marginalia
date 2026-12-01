import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db/schema";
import type { ConversationRow } from "./conversations";
import { groupComparisons, type Comparison } from "./compare";

type Db = SupabaseClient<Database>;

export const CONVERSATION_COLUMNS = "id, title, pinned, created_at, last_message_at" as const;

/** The index, ordered the way the composite index stores it. Row level security limits it to the reader's own. */
export async function listConversations(db: Db): Promise<ConversationRow[]> {
  const { data, error } = await db.from("conversations").select(CONVERSATION_COLUMNS).order("pinned", { ascending: false }).order("last_message_at", { ascending: false }).order("id");
  if (error) throw new Error(error.message);
  return data;
}

const STALE_MS = 90_000;

export type Source = { n: number; quote: string; page: number | null; title: string };
export type ThreadMessage = { id: string; role: "user" | "assistant"; content: string; status: string; created_at: string; reply_to: string | null; variant: "concise" | "thorough" | null; sources: Source[] };
/** `messages` is what the reader has kept. `comparisons` are pairs of answers still waiting for a choice. */
export type Thread = { id: string; title: string; messages: ThreadMessage[]; comparisons: Comparison[] };

/** One conversation with its messages and, for each answer, the passages it cites. Null if it is not the reader's. */
export async function loadThread(db: Db, id: string): Promise<Thread | null> {
  const { data: conversation, error } = await db.from("conversations").select("id, title").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!conversation) return null;

  const { data, error: messagesError } = await db
    .from("messages")
    .select("id, role, content, status, created_at, reply_to, variant, kept, citations(n, quote, passages(page, documents(title)))")
    .eq("conversation_id", id)
    .order("created_at")
    .order("id");
  if (messagesError) throw new Error(messagesError.message);

  const now = Date.now();
  const all = data.map((m) => ({
    kept: m.kept,
    message: {
      id: m.id,
      role: m.role as "user" | "assistant",
      content: m.content,
      // A row still marked streaming long after it started is a crash, not a live answer.
      status: m.status === "streaming" && now - Date.parse(m.created_at) >= STALE_MS ? "failed" : m.status,
      created_at: m.created_at,
      reply_to: m.reply_to,
      variant: (m.variant as ThreadMessage["variant"]) ?? null,
      sources: (m.citations ?? [])
        .map((c) => ({ n: c.n, quote: c.quote, page: c.passages?.page ?? null, title: c.passages?.documents?.title ?? "A removed document" }))
        .sort((a, b) => a.n - b.n),
    } satisfies ThreadMessage,
  }));
  return {
    id: conversation.id,
    title: conversation.title,
    messages: all.filter((x) => x.kept).map((x) => x.message),
    comparisons: groupComparisons(all.filter((x) => !x.kept).map((x) => x.message)),
  };
}
