import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { serviceDb } from "@/lib/db/service";
import type { Database } from "@/lib/db/schema";
import { streamComposition, humanPace } from "@/lib/model/stream";
import type { AskDb, ModelFn } from "./orchestrate";

const fail = (error: { message: string } | null) => {
  if (error) throw new Error(error.message);
};

/**
 * Maps the lifecycle's needs onto Postgres. Everything the reader could tamper with goes through their
 * own client, so row level security still applies. Only machine-written rows (the assistant's message
 * and its citations) use the service client, with the owner stated explicitly.
 */
export function askDb(db: SupabaseClient<Database>, readerId: string): AskDb {
  const machine = serviceDb();
  return {
    async countRecentPrompts(sinceIso) {
      const { count, error } = await db.from("messages").select("id", { count: "exact", head: true }).eq("role", "user").gte("created_at", sinceIso);
      fail(error);
      return count ?? 0;
    },
    async getConversation(id) {
      const { data, error } = await db.from("conversations").select("id, title").eq("id", id).maybeSingle();
      fail(error);
      return data;
    },
    async findStreaming(conversationId) {
      const { data, error } = await db.from("messages").select("id, created_at").eq("conversation_id", conversationId).eq("status", "streaming");
      fail(error);
      return data ?? [];
    },
    async recentQuestions(conversationId, limit) {
      const { data, error } = await db.from("messages").select("content").eq("conversation_id", conversationId).eq("role", "user").order("created_at", { ascending: false }).limit(limit);
      fail(error);
      return (data ?? []).map((m) => m.content);
    },
    async insertUserMessage(conversationId, content) {
      const { data, error } = await db.from("messages").insert({ conversation_id: conversationId, role: "user", content }).select("id").single();
      fail(error);
      return data!;
    },
    async getUserMessage(id, conversationId) {
      const { data, error } = await db.from("messages").select("id, content").eq("id", id).eq("conversation_id", conversationId).eq("role", "user").maybeSingle();
      fail(error);
      return data;
    },
    async deleteReplies(userMessageId) {
      const { error } = await db.from("messages").delete().eq("reply_to", userMessageId);
      fail(error);
    },
    async insertAssistant(conversationId, replyTo, meta) {
      const { data, error } = await machine
        .from("messages")
        .insert({ conversation_id: conversationId, owner_id: readerId, role: "assistant", content: "", status: "streaming", reply_to: replyTo, variant: meta.variant, kept: meta.kept })
        .select("id")
        .single();
      fail(error);
      return data!;
    },
    async updateAssistant(id, patch) {
      const { error } = await machine.from("messages").update(patch).eq("id", id).eq("owner_id", readerId);
      fail(error);
    },
    async deleteMessage(id) {
      const { error } = await machine.from("messages").delete().eq("id", id).eq("owner_id", readerId);
      fail(error);
    },
    async insertCitations(rows) {
      const { error } = await machine.from("citations").insert(rows.map((r) => ({ ...r, owner_id: readerId })));
      fail(error);
    },
    async setTitle(conversationId, title) {
      const { error } = await db.from("conversations").update({ title }).eq("id", conversationId);
      fail(error);
    },
    async search(query) {
      const { data, error } = await db.rpc("search_passages", { p_query: query, p_limit: 20 });
      fail(error);
      return data ?? [];
    },
    async countDocuments() {
      const { count, error } = await db.from("documents").select("id", { count: "exact", head: true });
      fail(error);
      return count ?? 0;
    },
  };
}

export const builtInModel: ModelFn = (composition, signal) => streamComposition(composition, { pace: humanPace(), thinkMs: 450, signal });
