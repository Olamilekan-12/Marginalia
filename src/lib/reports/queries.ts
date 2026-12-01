import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/lib/db/schema";
import { reportBodySchema, type ReportBody } from "./schema";

type Db = SupabaseClient<Database>;

export type ReportListItem = { id: string; title: string; created_at: string; conversation_id: string | null; summary: ReportBody["summary"] | null };
export type SavedReport = { id: string; title: string; created_at: string; conversation_id: string | null; body: ReportBody | null };

/** The list reads only the summary, not the whole body, so it stays light however long the reports are. */
export async function listReports(db: Db): Promise<ReportListItem[]> {
  const { data, error } = await db.from("reports").select("id, title, created_at, conversation_id, summary:body->summary").order("created_at", { ascending: false }).order("id");
  if (error) throw new Error(error.message);
  return data.map((r) => ({ ...r, summary: reportBodySchema.shape.summary.safeParse(r.summary).data ?? null }));
}

/** One report. A body that does not pass its schema comes back as null, so the page can say so instead of breaking. */
export async function loadReport(db: Db, id: string): Promise<SavedReport | null> {
  const { data, error } = await db.from("reports").select("id, title, created_at, conversation_id, body").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return { ...data, body: reportBodySchema.safeParse(data.body).data ?? null };
}

export const reportIdSchema = z.uuid();
