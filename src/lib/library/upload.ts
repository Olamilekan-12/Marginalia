import { kindOf, MIME, problemWith, storagePath, titleFromFilename } from "@/lib/ingest/files";

export type Stage = "sending" | "reading" | "ready" | "failed";
export type UploadResult = { ok: true; documentId: string } | { ok: false; message: string; documentId?: string };

/** The three outside calls an upload makes. Browser Supabase and fetch in the app, fakes in tests. */
export type UploadDeps = {
  ownerId: string;
  newId: () => string;
  putFile(path: string, file: File, contentType: string): Promise<{ error: string | null }>;
  removeFile(path: string): Promise<void>;
  insertDocument(row: { id: string; title: string; filename: string; mime: string; bytes: number; storage_path: string }): Promise<{ error: string | null; duplicate?: boolean }>;
  ingest(documentId: string): Promise<{ ok: true } | { ok: false; message: string }>;
};

/**
 * File to searchable document, one step at a time, undoing what it can when a step fails: a file with
 * no row is removed, a row with a file is kept (and shown as failed) so the reader can retry reading it.
 */
export async function uploadDocument(file: File, deps: UploadDeps, stage: (s: Stage) => void): Promise<UploadResult> {
  const problem = problemWith(file);
  if (problem) return fail(stage, problem);
  const kind = kindOf(file.name)!;

  const id = deps.newId();
  const path = storagePath(deps.ownerId, id, file.name);
  stage("sending");

  const put = await deps.putFile(path, file, MIME[kind]);
  if (put.error) return fail(stage, "The file could not be sent. Check your connection and try again.");

  const row = await deps.insertDocument({ id, title: titleFromFilename(file.name), filename: file.name, mime: MIME[kind], bytes: file.size, storage_path: path });
  if (row.error) {
    await deps.removeFile(path).catch(() => {});
    return fail(stage, "The document could not be saved. Try again.");
  }

  stage("reading");
  const read = await deps.ingest(id).catch(() => ({ ok: false as const, message: "The library could not be reached while reading the file." }));
  if (!read.ok) {
    stage("failed");
    return { ok: false, message: read.message, documentId: id };
  }
  stage("ready");
  return { ok: true, documentId: id };
}

function fail(stage: (s: Stage) => void, message: string): UploadResult {
  stage("failed");
  return { ok: false, message };
}
