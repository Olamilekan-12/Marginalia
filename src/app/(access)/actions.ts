"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { problemsOf, safeBack, signInSchema, signUpSchema, type AccessState } from "@/lib/auth/credentials";
import { serverDb } from "@/lib/db/server";

const typedEmail = (form: FormData) => String(form.get("email") ?? "");

export async function signIn(_: AccessState, form: FormData): Promise<AccessState> {
  const parsed = signInSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { problems: problemsOf(parsed.error), email: typedEmail(form) };

  const { error } = await (await serverDb()).auth.signInWithPassword(parsed.data);
  // Deliberately vague: the same words for an unknown address and a wrong password.
  if (error) return { notice: "We could not sign you in with those details.", email: parsed.data.email };

  redirect(safeBack(form.get("back")));
}

export async function signUp(_: AccessState, form: FormData): Promise<AccessState> {
  const parsed = signUpSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { problems: problemsOf(parsed.error), email: typedEmail(form) };

  const origin = (await headers()).get("origin") ?? "http://localhost:3000";
  const { data, error } = await (await serverDb()).auth.signUp({ ...parsed.data, options: { emailRedirectTo: `${origin}/auth/return` } });
  if (error) return { notice: error.message, email: parsed.data.email };

  // With email confirmation on there is no session yet, so ask them to check their inbox.
  if (!data.session) return { sentTo: parsed.data.email };
  redirect("/desk");
}

/** The no-signup way in: a seeded notebook anyone can explore. Credentials stay on the server. */
export async function enterDemo(): Promise<AccessState> {
  const email = process.env.DEMO_EMAIL;
  const password = process.env.DEMO_PASSWORD;
  if (!email || !password) return { notice: "The demo notebook is not set up on this server." };

  const { error } = await (await serverDb()).auth.signInWithPassword({ email, password });
  if (error) return { notice: "The demo notebook is unavailable right now." };
  redirect("/desk");
}

export async function signOut() {
  await (await serverDb()).auth.signOut();
  redirect("/sign-in");
}
