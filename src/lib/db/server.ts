import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { publicEnv } from "@/lib/env";
import type { Database } from "./schema";

/** One client per request, acting as the signed-in person, so row level security applies to every query. */
export async function serverDb() {
  const jar = await cookies();
  return createServerClient<Database>(publicEnv.url, publicEnv.publishableKey, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll(list) {
        try {
          list.forEach(({ name, value, options }) => jar.set(name, value, options));
        } catch {
          // Server components cannot write cookies. The proxy refreshes the session instead.
        }
      },
    },
  });
}

export type Reader = { id: string; email: string };

/** Who is asking, taken from a signature-checked token. The raw cookie is never trusted. */
export async function currentReader(): Promise<Reader | null> {
  const { data } = await (await serverDb()).auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  return { id: claims.sub, email: typeof claims.email === "string" ? claims.email : "" };
}
