"use server";

import { z } from "zod";
import { serverDb } from "@/lib/db/server";
import { titleSchema } from "@/lib/desk/conversations";
import { CONVERSATION_COLUMNS } from "@/lib/desk/queries";
import type { ConversationRow } from "@/lib/desk/conversations";
import { done, fail, refuse, type Outcome } from "@/lib/outcome";

const id = z.uuid();

export async function createConversation(): Promise<Outcome<ConversationRow>> {
  const { data, error } = await (await serverDb()).from("conversations").insert({}).select(CONVERSATION_COLUMNS).single();
  return error ? refuse(error) : done(data);
}

export async function renameConversation(conversationId: string, title: string): Promise<Outcome<ConversationRow>> {
  const parsedId = id.safeParse(conversationId);
  const parsedTitle = titleSchema.safeParse(title);
  if (!parsedId.success) return fail("That conversation does not exist.");
  if (!parsedTitle.success) return fail(parsedTitle.error.issues[0].message);

  const { data, error } = await (await serverDb()).from("conversations").update({ title: parsedTitle.data }).eq("id", parsedId.data).select(CONVERSATION_COLUMNS);
  if (error) return refuse(error);
  // Row level security hides other readers' rows, so zero rows means "not yours or already gone".
  return data.length ? done(data[0]) : fail("That conversation no longer exists.");
}

export async function pinConversation(conversationId: string, pinned: boolean): Promise<Outcome<ConversationRow>> {
  const parsed = id.safeParse(conversationId);
  if (!parsed.success) return fail("That conversation does not exist.");
  const { data, error } = await (await serverDb()).from("conversations").update({ pinned }).eq("id", parsed.data).select(CONVERSATION_COLUMNS);
  if (error) return refuse(error);
  return data.length ? done(data[0]) : fail("That conversation no longer exists.");
}

export async function deleteConversation(conversationId: string): Promise<Outcome<null>> {
  const parsed = id.safeParse(conversationId);
  if (!parsed.success) return fail("That conversation does not exist.");
  const { error } = await (await serverDb()).from("conversations").delete().eq("id", parsed.data);
  // Deleting something already gone is not a failure: the goal state is reached either way.
  return error ? refuse(error) : done(null);
}

/**
 * Keep one of two compared answers. The other is deleted, along with its citations. Keeping comes first:
 * if removing the other fails, the reader still has the answer they chose and can discard the leftover.
 */
export async function keepAnswer(messageId: string): Promise<Outcome<null>> {
  const parsed = id.safeParse(messageId);
  if (!parsed.success) return fail("That answer does not exist.");
  const db = await serverDb();

  const { data: picked, error } = await db.from("messages").select("id, reply_to, role, kept, status").eq("id", parsed.data).maybeSingle();
  if (error) return refuse(error);
  if (!picked || picked.role !== "assistant" || !picked.reply_to) return fail("That answer is no longer here.");
  if (picked.kept) return done(null); // already chosen: the goal state is reached
  if (picked.status === "streaming") return fail("That answer is still being written.");

  const kept = await db.from("messages").update({ kept: true }).eq("id", picked.id);
  if (kept.error) return refuse(kept.error);
  const removed = await db.from("messages").delete().eq("reply_to", picked.reply_to).eq("kept", false).neq("id", picked.id);
  return removed.error ? refuse(removed.error) : done(null);
}

/** Throw away both compared answers. The question stays, ready to be asked again. */
export async function discardComparison(questionId: string): Promise<Outcome<null>> {
  const parsed = id.safeParse(questionId);
  if (!parsed.success) return fail("That question does not exist.");
  const { error } = await (await serverDb()).from("messages").delete().eq("reply_to", parsed.data).eq("kept", false);
  return error ? refuse(error) : done(null);
}
