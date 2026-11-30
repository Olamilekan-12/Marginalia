import { z } from "zod";

const email = z.string().trim().toLowerCase().pipe(z.email("That does not look like an email address"));

export const signInSchema = z.object({ email, password: z.string().min(1, "Enter your password") });

export const signUpSchema = z.object({
  email,
  password: z
    .string()
    .min(10, "Use at least 10 characters")
    .max(72, "Use 72 characters or fewer")
    .refine((v) => /[a-z]/i.test(v) && /\d/.test(v), "Mix letters with at least one number"),
});

export type Field = "email" | "password";
export type AccessState = { problems?: Partial<Record<Field, string>>; notice?: string; sentTo?: string; email?: string };

/** First problem per field, so each input shows one clear message. */
export function problemsOf(error: z.ZodError): Partial<Record<Field, string>> {
  const out: Partial<Record<Field, string>> = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if ((key === "email" || key === "password") && !out[key]) out[key] = issue.message;
  }
  return out;
}

/** Same-site relative paths only. Anything that could leave the site falls back to the desk. */
export function safeBack(value: unknown, fallback = "/desk"): string {
  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  return value;
}
