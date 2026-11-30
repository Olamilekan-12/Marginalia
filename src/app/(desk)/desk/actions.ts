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
