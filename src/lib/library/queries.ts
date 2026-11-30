import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db/schema";

export type DocumentStatus = "uploaded" | "processing" | "ready" | "failed";
export type DocumentRow = {
  id: string;
  title: string;
  filename: string;
  mime: string;
  bytes: number;
  status: DocumentStatus;
  page_count: number | null;
  error: string | null;
  created_at: string;
  passages: number;
};

const STALE_MS = 3 * 60_000;

/** The reader's documents, newest first. A "processing" row that has gone quiet is shown as failed, so it can be retried. */
export async function listDocuments(db: SupabaseClient<Database>, now = Date.now()): Promise<DocumentRow[]> {
  const { data, error } = await db
    .from("documents")
    .select("id, title, filename, mime, bytes, status, page_count, error, created_at, processing_since, passages(count)")
    .order("created_at", { ascending: false })
    .order("id");
  if (error) throw new Error(error.message);
  return data.map(({ processing_since, passages, ...d }) => {
    const dead = d.status === "processing" && (!processing_since || now - Date.parse(processing_since) >= STALE_MS);
    return {
      ...d,
      status: (dead ? "failed" : d.status) as DocumentStatus,
      error: dead ? "Reading this file stopped part way. Try again." : d.error,
      passages: passages[0]?.count ?? 0,
    };
  });
}
