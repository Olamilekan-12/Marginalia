import { z } from "zod";

// Each variable is read by its literal name: Next only inlines NEXT_PUBLIC_* values it can see written out.
export const publicEnv = z
  .object({ url: z.url(), publishableKey: z.string().min(20) })
  .parse({ url: process.env.NEXT_PUBLIC_SUPABASE_URL, publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY });
