import { createBrowserClient } from "@supabase/ssr";
import { publicEnv } from "@/lib/env";
import type { Database } from "./schema";

/** For client components: uploads to storage and anything that must talk to Supabase from the browser. */
export const browserDb = () => createBrowserClient<Database>(publicEnv.url, publicEnv.publishableKey);
