import { describe, expect, it, vi } from "vitest";
import { uploadDocument, type Stage, type UploadDeps } from "./upload";

const file = (name = "Sleep review.pdf", body = "x") => new File([body], name);

function harness(over: Partial<UploadDeps> = {}) {
  const log: string[] = [];
  const stages: Stage[] = [];
  const deps: UploadDeps = {
    ownerId: "owner-1",
    newId: () => "doc-1",
    putFile: async (path, _f, type) => (log.push(`put ${path} ${type}`), { error: null }),
    removeFile: async (path) => void log.push(`remove ${path}`),
    insertDocument: async (row) => (log.push(`insert ${row.title}`), { error: null }),
    ingest: async (id) => (log.push(`ingest ${id}`), { ok: true }),
    ...over,
  };
  return { deps, log, stages, run: (f: File) => uploadDocument(f, deps, (s) => stages.push(s)) };
}

describe("uploadDocument", () => {
  it("sends, saves, reads, in that order, into the owner's own folder", async () => {
    const h = harness();
    expect(await h.run(file())).toEqual({ ok: true, documentId: "doc-1" });
    expect(h.log).toEqual(["put owner-1/doc-1/Sleep-review.pdf application/pdf", "insert Sleep review", "ingest doc-1"]);
    expect(h.stages).toEqual(["sending", "reading", "ready"]);
  });

  it("refuses a bad file before anything leaves the browser", async () => {
    const h = harness();
    const result = await h.run(file("malware.exe"));
    expect(result).toMatchObject({ ok: false, message: expect.stringMatching(/not a PDF/) });
    expect(h.log).toEqual([]);
    expect(h.stages).toEqual(["failed"]);
  });

  it("reports a failed send without creating a row", async () => {
    const insert = vi.fn();
    const h = harness({ putFile: async () => ({ error: "network" }), insertDocument: insert });
    expect(await h.run(file())).toMatchObject({ ok: false, message: expect.stringMatching(/could not be sent/) });
    expect(insert).not.toHaveBeenCalled();
  });

  it("removes the file when the row cannot be saved, so nothing is orphaned", async () => {
    const h = harness({ insertDocument: async () => ({ error: "boom" }) });
    expect(await h.run(file())).toMatchObject({ ok: false });
    expect(h.log).toContain("remove owner-1/doc-1/Sleep-review.pdf");
  });

  it("keeps the document when reading fails, and says which one, so it can be retried", async () => {
    const h = harness({ ingest: async () => ({ ok: false, message: "No readable text was found." }) });
    expect(await h.run(file())).toEqual({ ok: false, message: "No readable text was found.", documentId: "doc-1" });
    expect(h.log.some((l) => l.startsWith("remove"))).toBe(false);
    expect(h.stages.at(-1)).toBe("failed");
  });

  it("survives the ingest request itself failing", async () => {
    const h = harness({ ingest: async () => Promise.reject(new Error("offline")) });
    expect(await h.run(file())).toMatchObject({ ok: false, documentId: "doc-1" });
  });
});
