import { z } from "zod";
import { currentReader, serverDb } from "@/lib/db/server";
import { askDb, builtInModel } from "@/lib/ask/deps";
import { runAsk, MAX_QUESTION } from "@/lib/ask/orchestrate";
import { encodeEvent, type AskEvent } from "@/lib/ask/protocol";

export const dynamic = "force-dynamic";

const body = z.object({
  conversationId: z.string().uuid(),
  question: z.string().max(MAX_QUESTION * 2).default(""),
  retryOf: z.string().uuid().optional(),
  compare: z.boolean().optional(),
});

const json = (data: unknown, status: number) => Response.json(data, { status, headers: { "cache-control": "no-store" } });

export async function POST(request: Request) {
  const reader = await currentReader();
  if (!reader) return json({ error: "Sign in to ask questions." }, 401);
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: "That request was not understood." }, 400);

  const db = askDb(await serverDb(), reader.id);
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const emit = (e: AskEvent) => controller.enqueue(encoder.encode(encodeEvent(e)));
      try {
        await runAsk(parsed.data, { db, model: builtInModel }, emit, request.signal);
      } catch (error) {
        // A database failure before the answer began. Say so plainly rather than cutting the stream.
        console.error("ask failed", error);
        try {
          emit({ type: "error", message: "Something went wrong on our side. Your question was not lost; try again." });
        } catch {}
      }
      try {
        controller.close();
      } catch {}
    },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
}
