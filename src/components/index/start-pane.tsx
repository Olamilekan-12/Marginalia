"use client";

import { PlusIcon, SpinnerIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { NotebookArt } from "./notebook-art";
import { useCreate } from "./use-conversations";

/** What the reading pane shows before a conversation is chosen. */
export function StartPane() {
  const create = useCreate();
  return (
    <div className="flex min-h-[26rem] flex-col items-center justify-center text-center">
      <NotebookArt className="w-56" />
      <h2 className="mt-8 font-serif text-[2rem] leading-tight tracking-[-0.01em]">Ask your documents</h2>
      <p className="mt-3 max-w-md font-serif text-[1.1rem] text-ink-2">Choose a conversation from the index, or start a new one. Every answer shows the passage it came from.</p>
      <Button tone="ink" size="lg" className="mt-7" onClick={() => create.mutate()} disabled={create.isPending}>
        {create.isPending ? <SpinnerIcon /> : <PlusIcon className="size-4" />}
        Start a conversation
      </Button>
    </div>
  );
}
