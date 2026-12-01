"use server";

import { z } from "zod";
import { serverDb } from "@/lib/db/server";
import { titleSchema } from "@/lib/desk/conversations";
import { loadThread } from "@/lib/desk/queries";
import { done, fail, refuse, type Outcome } from "@/lib/outcome";
import { buildReport } from "@/lib/reports/build";

const id = z.uuid();

/** Snapshot a conversation's kept answers into a report. The thread is read through the reader's own session. */
export async function createReport(conversationId: string): Promise<Outcome<{ id: string }>> {
  const parsed = id.safeParse(conversationId);
  if (!parsed.success) return fail("That conversation does not exist.");
  const db = await serverDb();

  const thread = await loadThread(db, parsed.data);
  if (!thread) return fail("That conversation no longer exists.");
  if (thread.comparisons.length) return fail("Keep one of the compared answers first, so the report uses the one you chose.");
  const body = buildReport(thread);
  if (!body) return fail("There is nothing to report yet. Ask a question and let it finish first.");

  const title = thread.title === "Untitled conversation" ? "Untitled report" : thread.title;
  const { data, error } = await db.from("reports").insert({ conversation_id: thread.id, title, body }).select("id").single();
  return error ? refuse(error) : done({ id: data.id });
}

export async function renameReport(reportId: string, title: string): Promise<Outcome<{ title: string }>> {
  const parsedId = id.safeParse(reportId);
  const parsedTitle = titleSchema.safeParse(title);
  if (!parsedId.success) return fail("That report does not exist.");
  if (!parsedTitle.success) return fail(parsedTitle.error.issues[0].message);
  const { data, error } = await (await serverDb()).from("reports").update({ title: parsedTitle.data }).eq("id", parsedId.data).select("title");
  if (error) return refuse(error);
  return data.length ? done({ title: data[0].title }) : fail("That report no longer exists.");
}

export async function deleteReport(reportId: string): Promise<Outcome<null>> {
  const parsed = id.safeParse(reportId);
  if (!parsed.success) return fail("That report does not exist.");
  const { error } = await (await serverDb()).from("reports").delete().eq("id", parsed.data);
  // Deleting something already gone is not a failure: the goal state is reached either way.
  return error ? refuse(error) : done(null);
}
