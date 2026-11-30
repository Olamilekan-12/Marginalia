import "server-only";
import { createClient } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env";
import type { Database } from "./schema";

/**
 * Bypasses row level security. Used only for machine-written rows (assistant messages, passages,
 * citations, ingest status), and only after the calling code has proved who is asking.
 */
export function serviceDb() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error("SUPABASE_SECRET_KEY is not set");
  return createClient<Database>(publicEnv.url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
