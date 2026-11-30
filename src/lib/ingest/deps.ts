import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db/schema";
import { serviceDb } from "@/lib/db/service";
import type { IngestDeps } from "./run";

const BATCH = 200;
/** A run that began this long ago and never finished is treated as dead, so the document can be read again. */
export const STALE_LOCK_MS = 3 * 60_000;

const check = (error: { message: string } | null) => {
  if (error) throw new Error(error.message);
};

/**
 * Reading goes through the reader's own client, so row level security decides what they may touch.
 * Writing passages and status is the job's alone, so those use the service client, always scoped to
 * the owner who was just proved to hold the document.
 */
export function ingestDeps(db: SupabaseClient<Database>, readerId: string, now = Date.now): IngestDeps {
  const machine = serviceDb();
  return {
    async getDocument(id) {
      const { data, error } = await db.from("documents").select("id, filename, status, processing_since").eq("id", id).maybeSingle();
      check(error);
      if (!data) return null;
      const dead = data.status === "processing" && (!data.processing_since || now() - Date.parse(data.processing_since) >= STALE_LOCK_MS);
      return { id: data.id, filename: data.filename, status: dead ? "failed" : data.status };
    },
    async download(id) {
      const { data: doc, error } = await db.from("documents").select("storage_path").eq("id", id).single();
      check(error);
      const { data, error: downloadError } = await db.storage.from("documents").download(doc!.storage_path);
      check(downloadError);
      return new Uint8Array(await data!.arrayBuffer());
    },
    async setStatus(id, patch) {
      const { error } = await machine
        .from("documents")
        .update({ ...patch, processing_since: patch.status === "processing" ? new Date(now()).toISOString() : null })
        .eq("id", id)
        .eq("owner_id", readerId);
      check(error);
    },
    async replacePassages(id, passages) {
      check((await machine.from("passages").delete().eq("document_id", id).eq("owner_id", readerId)).error);
      for (let i = 0; i < passages.length; i += BATCH) {
        const rows = passages.slice(i, i + BATCH).map((p) => ({ document_id: id, owner_id: readerId, ordinal: p.ordinal, page: p.page, body: p.body }));
        check((await machine.from("passages").insert(rows)).error);
      }
    },
  };
}
