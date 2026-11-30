"use server";

import { z } from "zod";
import { serverDb } from "@/lib/db/server";
import { done, fail, refuse, type Outcome } from "@/lib/outcome";

/** Removes the file and the document. Passages go with it; citations to it are removed by the cascade too. */
export async function deleteDocument(documentId: string): Promise<Outcome<null>> {
  const parsed = z.uuid().safeParse(documentId);
  if (!parsed.success) return fail("That document does not exist.");
  const db = await serverDb();

  const { data: doc, error } = await db.from("documents").select("storage_path").eq("id", parsed.data).maybeSingle();
  if (error) return refuse(error);
  if (!doc) return done(null); // already gone: the goal state is reached

  // Row first. If the file removal then fails we leave an orphan file, which is harmless; the reverse would leave a row with no file.
  const removed = await db.from("documents").delete().eq("id", parsed.data);
  if (removed.error) return refuse(removed.error);
  await db.storage.from("documents").remove([doc.storage_path]);
  return done(null);
}
