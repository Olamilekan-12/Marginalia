// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { extractText, IngestError } from "./extract";
import { formatBytes, kindOf, MAX_BYTES, problemWith, safeFilename, storagePath, titleFromFilename } from "./files";
import { ingestDocument, type IngestDeps } from "./run";

/** A real, minimal PDF with one line of text per page. Built by hand so the test needs no fixture file. */
function pdfWith(...pages: string[]): Uint8Array {
  const objects: string[] = [];
  const kids = pages.map((_, i) => `${3 + i * 2} 0 R`).join(" ");
  objects.push("<< /Type /Catalog /Pages 2 0 R >>", `<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`);
  pages.forEach((text, i) => {
    const stream = `BT /F1 14 Tf 40 700 Td (${text}) Tj ET`;
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${4 + i * 2} 0 R /Resources << /Font << /F1 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> >> >> >>`, `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  });
  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((o, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new TextEncoder().encode(out);
}

describe("file rules", () => {
  it("decides the kind by extension, not by the browser's guess", () => {
    expect(kindOf("Review.PDF")).toBe("pdf");
    expect(kindOf("notes.md")).toBe("markdown");
    expect(kindOf("notes.txt")).toBe("text");
    expect(kindOf("archive.zip")).toBeNull();
    expect(kindOf("README")).toBeNull();
  });

  it("explains why a file is refused", () => {
    expect(problemWith({ name: "a.pdf", size: 10 })).toBeNull();
    expect(problemWith({ name: "a.exe", size: 10 })).toMatch(/not a PDF/);
    expect(problemWith({ name: "a.txt", size: 0 })).toMatch(/empty/);
    expect(problemWith({ name: "a.txt", size: MAX_BYTES + 1 })).toMatch(/over 10 MB/);
    expect(problemWith({ name: "a.txt", size: MAX_BYTES })).toBeNull();
  });

  it("makes titles and storage keys safe", () => {
    expect(titleFromFilename("quarterly_sleep-review.final.pdf")).toBe("Quarterly sleep review final");
    expect(titleFromFilename(".pdf")).toBe("Untitled document");
    expect(safeFilename("Résumé (final) ../x.pdf")).toBe("Resume-final-.-x.pdf");
    expect(safeFilename("../../etc/passwd")).not.toContain("..");
    expect(safeFilename("???")).toBe("document");
    expect(safeFilename("...")).toBe("document");
    expect(storagePath("o", "d", "a b.pdf")).toBe("o/d/a-b.pdf");
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2 KB");
    expect(formatBytes(3.5 * 1024 * 1024)).toBe("3.5 MB");
  });
});

describe("extractText", () => {
  it("reads text and strips a byte order mark", async () => {
    const bytes = new TextEncoder().encode("﻿Sleep helps memory settle overnight.");
    expect(await extractText(bytes, "text")).toEqual({ text: "Sleep helps memory settle overnight.", pages: 1 });
  });

  it("refuses binary data and near-empty files with a reason", async () => {
    await expect(extractText(new Uint8Array([72, 0, 105, 0, 0, 0]), "text")).rejects.toThrow(/binary/);
    await expect(extractText(new TextEncoder().encode("  \n "), "markdown")).rejects.toThrow(/No readable text/);
  });

  it("reads a PDF page by page, separated by form feeds", async () => {
    const out = await extractText(pdfWith("Alpha page holds the first finding.", "Beta page holds the second finding."), "pdf");
    expect(out.pages).toBe(2);
    const [first, second] = out.text.split("\f");
    expect(first).toContain("first finding");
    expect(second).toContain("second finding");
  });

  it("says so when a PDF cannot be opened", async () => {
    await expect(extractText(new TextEncoder().encode("not a pdf at all"), "pdf")).rejects.toBeInstanceOf(IngestError);
  });
});

function fakeDeps(over: Partial<IngestDeps> & { status?: string; filename?: string } = {}) {
  const calls: string[] = [];
  let passages = 0;
  const deps: IngestDeps = {
    getDocument: async (id) => ({ id, filename: over.filename ?? "a.txt", status: over.status ?? "uploaded" }),
    download: async () => new TextEncoder().encode("Sleep strengthens memory by replaying the day's learning.\n\nSpindles matter for the transfer of facts into long-term storage."),
    setStatus: async (_id, patch) => void calls.push(`${patch.status}${patch.error ? `:${patch.error}` : ""}`),
    replacePassages: async (_id, p) => void (passages = p.length),
    ...over,
  };
  return { deps, calls, passages: () => passages };
}

describe("ingestDocument", () => {
  it("reads a document and ends ready with a passage count", async () => {
    const t = fakeDeps();
    const result = await ingestDocument("d1", t.deps);
    expect(result).toEqual({ ok: true, passages: 1, pages: 1 });
    expect(t.calls).toEqual(["processing", "ready"]);
    expect(t.passages()).toBe(1);
  });

  it("does nothing for a missing document, or one already being read", async () => {
    const replace = vi.fn();
    expect(await ingestDocument("x", { ...fakeDeps().deps, getDocument: async () => null, replacePassages: replace })).toMatchObject({ ok: false });
    expect(await ingestDocument("x", { ...fakeDeps({ status: "processing" }).deps, replacePassages: replace })).toMatchObject({ ok: false, message: expect.stringMatching(/already/) });
    expect(replace).not.toHaveBeenCalled();
  });

  it("fails honestly: a readable reason for explainable errors, a vague one for ours", async () => {
    const empty = fakeDeps({ download: async () => new TextEncoder().encode("   ") });
    expect(await ingestDocument("d", empty.deps)).toMatchObject({ ok: false, message: expect.stringMatching(/No readable text/) });
    expect(empty.calls.at(-1)).toMatch(/^failed:No readable text/);

    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const broken = fakeDeps({ download: async () => Promise.reject(new Error("connect ECONNREFUSED 10.0.0.5")) });
    const result = await ingestDocument("d", broken.deps);
    spy.mockRestore();
    expect(result).toEqual({ ok: false, message: "Something went wrong while reading that file." });
    expect(broken.calls.at(-1)).not.toMatch(/ECONNREFUSED/);
  });

  it("marks an unsupported file failed without downloading it", async () => {
    const download = vi.fn();
    const t = fakeDeps({ filename: "x.zip", download });
    expect(await ingestDocument("d", t.deps)).toMatchObject({ ok: false });
    expect(download).not.toHaveBeenCalled();
    expect(t.calls).toEqual(["failed:That kind of file cannot be read."]);
  });
});
