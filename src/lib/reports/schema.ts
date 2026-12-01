import { z } from "zod";

/**
 * The shape of a saved report's body. The database only promises "a JSON object", and a reader can write
 * whatever they like into their own rows, so anything read back is checked against this first.
 */
export const reportBodySchema = z.object({
  version: z.literal(1),
  summary: z.object({
    questions: z.number().int().min(0),
    sources: z.number().int().min(0),
    documents: z.number().int().min(0),
    findings: z.array(z.string()),
    /** Questions left out because a report holds at most MAX_SECTIONS. */
    omitted: z.number().int().min(0).default(0),
  }),
  sections: z.array(z.object({ question: z.string(), answer: z.string(), status: z.enum(["complete", "stopped"]) })),
  sources: z.array(z.object({ n: z.number().int().positive(), title: z.string(), page: z.number().int().nullable(), quote: z.string() })),
});

export type ReportBody = z.infer<typeof reportBodySchema>;
export type ReportSource = ReportBody["sources"][number];
