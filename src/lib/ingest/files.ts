/** What a reader may upload, decided in one place so the form, the server and the database agree. */
export const MAX_BYTES = 10 * 1024 * 1024;

export type Kind = "pdf" | "text" | "markdown";
export const MIME: Record<Kind, string> = { pdf: "application/pdf", text: "text/plain", markdown: "text/markdown" };

const BY_EXTENSION: Record<string, Kind> = { pdf: "pdf", txt: "text", text: "text", md: "markdown", markdown: "markdown" };

/** Browsers disagree about mime types (a .md is often "" or text/plain), so the extension decides. */
export function kindOf(filename: string): Kind | null {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  return filename.includes(".") ? (BY_EXTENSION[ext] ?? null) : null;
}

export type Candidate = { name: string; size: number };

/** Null when the file is acceptable, otherwise a sentence that says what to change. */
export function problemWith(file: Candidate): string | null {
  if (!kindOf(file.name)) return `${shorten(file.name)} is not a PDF, text or Markdown file.`;
  if (file.size === 0) return `${shorten(file.name)} is empty.`;
  if (file.size > MAX_BYTES) return `${shorten(file.name)} is over ${MAX_BYTES / 1024 / 1024} MB.`;
  return null;
}

const shorten = (name: string) => (name.length > 40 ? `${name.slice(0, 37)}...` : name);

/** "quarterly_sleep-review.final.pdf" becomes "Quarterly sleep review final". */
export function titleFromFilename(filename: string): string {
  const base = filename.replace(/\.[^.]+$/, "").replace(/[_\-.]+/g, " ").replace(/\s+/g, " ").trim();
  const title = base ? base[0].toUpperCase() + base.slice(1) : "Untitled document";
  return title.slice(0, 160);
}

/** Storage keys are strict. Keep letters, digits, dot, dash and underscore; everything else becomes a dash. */
export function safeFilename(filename: string): string {
  const cleaned = filename
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/\.{2,}/g, ".")
    .replace(/^[.-]+/, "")
    .slice(-120);
  return cleaned || "document";
}

/** <owner>/<document>/<file>. The database check `documents_path_matches_owner` insists on this exact shape. */
export const storagePath = (ownerId: string, documentId: string, filename: string) => `${ownerId}/${documentId}/${safeFilename(filename)}`;

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
