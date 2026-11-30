import { extractText, IngestError, type Extracted } from "./extract";
import { kindOf } from "./files";
import { splitIntoPassages, type Passage } from "./passages";

export type StoredDocument = { id: string; filename: string; status: string };

/** What the ingest job needs from outside. Real storage and Postgres in production, plain objects in tests. */
export type IngestDeps = {
  getDocument(id: string): Promise<StoredDocument | null>;
  download(id: string): Promise<Uint8Array>;
  setStatus(id: string, patch: { status: "processing" | "ready" | "failed"; page_count?: number | null; error?: string | null }): Promise<void>;
  replacePassages(id: string, passages: Passage[]): Promise<void>;
  extract?: (bytes: Uint8Array, kind: NonNullable<ReturnType<typeof kindOf>>) => Promise<Extracted>;
};

export type IngestResult = { ok: true; passages: number; pages: number } | { ok: false; message: string };

/**
 * Read an uploaded file into searchable passages. Safe to run twice on the same document: passages are
 * replaced, never appended. The document always ends as "ready" or "failed", with a reason a person can read.
 */
export async function ingestDocument(documentId: string, deps: IngestDeps): Promise<IngestResult> {
  const doc = await deps.getDocument(documentId);
  if (!doc) return { ok: false, message: "That document no longer exists." };
  if (doc.status === "processing") return { ok: false, message: "That document is already being read." };

  const kind = kindOf(doc.filename);
  if (!kind) {
    const message = "That kind of file cannot be read.";
    await deps.setStatus(doc.id, { status: "failed", error: message });
    return { ok: false, message };
  }

  await deps.setStatus(doc.id, { status: "processing", error: null });
  try {
    const bytes = await deps.download(doc.id);
    const { text, pages } = await (deps.extract ?? extractText)(bytes, kind);
    const passages = splitIntoPassages(text);
    if (!passages.length) throw new IngestError("No readable text was found in that file.");
    await deps.replacePassages(doc.id, passages);
    await deps.setStatus(doc.id, { status: "ready", page_count: pages, error: null });
    return { ok: true, passages: passages.length, pages };
  } catch (error) {
    // Explainable problems are shown as written. Anything else is ours, so it is logged and kept vague.
    const message = error instanceof IngestError ? error.message : "Something went wrong while reading that file.";
    if (!(error instanceof IngestError)) console.error("ingest failed", error);
    await deps.setStatus(doc.id, { status: "failed", error: message }).catch(() => {});
    return { ok: false, message };
  }
}
