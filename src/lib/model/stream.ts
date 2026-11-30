import type { Composition, Source } from "./compose";

export type ModelEvent = { type: "text"; text: string } | { type: "cite"; source: Source };
export type Pace = (chunk: string) => number;

/** Human-ish rhythm: a steady stream with small random variation, and a breath after commas and full stops. */
export const humanPace = (random: () => number = Math.random): Pace => (chunk) => {
  const base = 14 + random() * 20;
  if (/[.!?]["')\]]?\s*$/.test(chunk)) return base + 90;
  if (/[,;:]\s*$/.test(chunk)) return base + 35;
  return base;
};
export const noPace: Pace = () => 0;

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve) => {
    if (ms <= 0 || signal?.aborted) return resolve();
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => (clearTimeout(t), resolve()), { once: true });
  });

/** Group the text into chunks of one to three words, keeping whitespace attached so nothing is lost. */
export function chunkText(text: string, random: () => number = Math.random): string[] {
  const pieces = text.match(/\S+\s*|\s+/g) ?? [];
  const chunks: string[] = [];
  for (let i = 0; i < pieces.length; ) {
    const take = 1 + Math.floor(random() * 3);
    chunks.push(pieces.slice(i, i + take).join(""));
    i += take;
  }
  return chunks;
}

/**
 * Stream a composition: a short "thinking" pause, then the text a few words at a time. A source is
 * announced the moment its [n] marker has been written, so the margin fills in as the answer does.
 * An abort ends the stream cleanly between chunks, never in the middle of one.
 */
export async function* streamComposition(c: Composition, opts: { pace?: Pace; thinkMs?: number; signal?: AbortSignal; random?: () => number } = {}): AsyncGenerator<ModelEvent> {
  const { pace = humanPace(), thinkMs = 450, signal, random = Math.random } = opts;
  await sleep(thinkMs, signal);
  const announced = new Set<number>();

  for (const chunk of chunkText(c.text, random)) {
    if (signal?.aborted) return;
    yield { type: "text", text: chunk };
    for (const m of chunk.matchAll(/\[(\d{1,2})\]/g)) {
      const source = c.sources.find((s) => s.n === Number(m[1]));
      if (source && !announced.has(source.n)) {
        announced.add(source.n);
        yield { type: "cite", source };
      }
    }
    await sleep(pace(chunk), signal);
  }
}
