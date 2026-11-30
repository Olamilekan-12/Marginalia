"use client";

import Link from "next/link";
import { useActionState } from "react";
import { enterDemo, signIn, signUp } from "@/app/(access)/actions";
import type { AccessState } from "@/lib/auth/credentials";
import { TextField } from "@/components/ui/field";
import { PendingButton } from "./pending-button";
import { SecretField } from "./secret-field";

const start: AccessState = {};

export function AccessForm({ mode, back }: { mode: "sign-in" | "sign-up"; back?: string }) {
  const [state, submit] = useActionState(mode === "sign-in" ? signIn : signUp, start);
  const [demo, openDemo] = useActionState(enterDemo, start);
  const registering = mode === "sign-up";

  if (state.sentTo) {
    return (
      <div role="status" className="border-l-2 border-pen pl-4">
        <p className="font-serif text-xl">Check your inbox</p>
        <p className="mt-2 text-[15px] text-ink-2">
          A confirmation link is on its way to <span className="font-mono text-[13px] text-ink">{state.sentTo}</span>. It opens your notebook already signed in.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-8">
      <form action={submit} noValidate className="grid gap-6">
        {back && <input type="hidden" name="back" value={back} />}
        <TextField label="Email" name="email" type="email" autoComplete="email" inputMode="email" placeholder="you@example.com" defaultValue={state.email} error={state.problems?.email} required />
        <SecretField
          label="Password"
          name="password"
          autoComplete={registering ? "new-password" : "current-password"}
          hint={registering ? "Ten characters or more, with at least one number." : undefined}
          error={state.problems?.password}
          required
        />
        {state.notice && (
          <p role="alert" className="border-l-2 border-alert pl-3 text-[14px] text-alert">
            {state.notice}
          </p>
        )}
        <PendingButton tone="ink" size="lg" className="w-full">
          {registering ? "Create my notebook" : "Open my notebook"}
        </PendingButton>
      </form>

      <div className="flex items-center gap-4 text-[12px] text-ink-3" aria-hidden>
        <span className="h-px flex-1 bg-rule" />
        or
        <span className="h-px flex-1 bg-rule" />
      </div>

      <form action={openDemo} className="grid gap-2">
        <PendingButton tone="outline" size="lg" className="w-full">
          Look around the demo notebook
        </PendingButton>
        <p className="text-[13px] text-ink-3">Pre-filled with three papers and a few conversations. No signup.</p>
        {demo.notice && (
          <p role="alert" className="text-[13px] text-alert">
            {demo.notice}
          </p>
        )}
      </form>

      <p className="text-[14px] text-ink-2">
        {registering ? "Already have a notebook? " : "New here? "}
        <Link href={registering ? "/sign-in" : "/sign-up"} className="text-ink underline decoration-rule-strong underline-offset-[5px] hover:decoration-pen">
          {registering ? "Sign in" : "Start one"}
        </Link>
      </p>
    </div>
  );
}
