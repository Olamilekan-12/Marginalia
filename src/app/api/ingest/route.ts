import { z } from "zod";
import { currentReader, serverDb } from "@/lib/db/server";
import { ingestDeps } from "@/lib/ingest/deps";
import { ingestDocument } from "@/lib/ingest/run";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const body = z.object({ documentId: z.string().uuid() });
const json = (data: unknown, status: number) => Response.json(data, { status, headers: { "cache-control": "no-store" } });

export async function POST(request: Request) {
  const reader = await currentReader();
  if (!reader) return json({ error: "Sign in to continue." }, 401);
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: "That request was not understood." }, 400);

  const result = await ingestDocument(parsed.data.documentId, ingestDeps(await serverDb(), reader.id));
  // A document that could not be read is a normal outcome, not a server fault: 200 with the reason.
  return json(result, 200);
}
