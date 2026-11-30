import type { Kind } from "./files";

export type Extracted = { text: string; pages: number };

/** An ordinary, explainable failure: the message is safe to show the reader as it is. */
export class IngestError extends Error {}

const MIN_TEXT = 20;

/**
 * File bytes to text. Pages are separated by a form feed, which is what the passage splitter reads, so
 * a citation can name the right page. PDF support is loaded on demand: text files never pay for it.
 */
export async function extractText(bytes: Uint8Array, kind: Kind): Promise<Extracted> {
  if (kind === "pdf") return fromPdf(bytes);
  const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes).replace(/^﻿/, "").replace(/\f/g, "\n");
  if (text.includes("\u0000")) throw new IngestError("That file looks like binary data, not text.");
  return ensureReadable({ text, pages: 1 });
}

async function fromPdf(bytes: Uint8Array): Promise<Extracted> {
  const { getDocumentProxy, extractText: pdfText } = await import("unpdf");
  let pages: string[];
  try {
    // unpdf takes ownership of the buffer it is given, so it gets a copy.
    const pdf = await getDocumentProxy(new Uint8Array(bytes));
    pages = (await pdfText(pdf, { mergePages: false })).text;
  } catch {
    throw new IngestError("That PDF could not be opened. It may be damaged or password protected.");
  }
  return ensureReadable({ text: pages.map((p) => p.replace(/\f/g, " ")).join("\f"), pages: pages.length });
}

function ensureReadable(out: Extracted): Extracted {
  if (out.text.replace(/\s+/g, "").length < MIN_TEXT) {
    throw new IngestError("No readable text was found. If this is a scan, it needs text recognition first.");
  }
  return out;
}
