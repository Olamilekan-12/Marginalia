"use client";

import { Button } from "@/components/ui/button";

export default function DeskError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="mx-auto max-w-md border-l-2 border-alert py-2 pl-5">
      <p className="font-serif text-2xl">This page could not be opened</p>
      <p className="mt-2 text-[15px] text-ink-2">Something went wrong on our side. Nothing you wrote has been lost. Try again, and if it keeps happening, quote the reference below.</p>
      {error.digest && <p className="mt-3 font-mono text-xs text-ink-3">ref {error.digest}</p>}
      <Button className="mt-5" tone="outline" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}
