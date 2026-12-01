"use client";

import { useRef } from "react";
import { SendIcon, StopIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Keycap } from "@/components/ui/keycap";
import { Toggle } from "@/components/ui/toggle";
import { MAX_QUESTION } from "@/lib/ask/limits";

type Props = {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  onStop: () => void;
  busy: boolean;
  notice?: string;
  compare: boolean;
  onCompareChange: (on: boolean) => void;
  /** Why asking is paused, when it is (a comparison is waiting for a choice). */
  paused?: string;
  /** Bumped by the shell to pull focus back here, for example after a stopped answer. */
  autoFocus?: boolean;
};

/** The question box. Enter sends, Shift+Enter adds a line, Esc stops an answer in progress. */
export function Composer({ value, onChange, onSend, onStop, busy, notice, compare, onCompareChange, paused, autoFocus }: Props) {
  const field = useRef<HTMLTextAreaElement>(null);
  const empty = !value.trim() || Boolean(paused);
  const near = value.length > MAX_QUESTION - 200;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (busy) onStop();
        else if (!empty) onSend();
      }}
      className="pointer-events-auto border border-ink/70 bg-paper shadow-[0_-8px_24px_-12px_oklch(0.2_0.02_60/0.25)] focus-within:border-pen"
    >
      {paused && (
        <p role="status" className="border-b border-rule bg-paper-2 px-4 py-2 text-[13px] text-ink-2">
          {paused}
        </p>
      )}
      {notice && (
        <p role="alert" className="border-b border-alert/40 bg-alert/5 px-4 py-2 text-[13px] text-alert">
          {notice}
        </p>
      )}
      <label htmlFor="question" className="sr-only">
        Ask your library
      </label>
      <textarea
        id="question"
        ref={field}
        rows={1}
        autoFocus={autoFocus}
        value={value}
        maxLength={MAX_QUESTION}
        placeholder="Ask something your documents can answer"
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && busy) return onStop();
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            if (!busy && !empty) onSend();
          }
        }}
        className="block max-h-44 min-h-[3.25rem] w-full resize-none bg-transparent px-4 pb-1 pt-3.5 font-serif text-[1.05rem] leading-relaxed text-ink outline-none [field-sizing:content] placeholder:text-ink-3"
      />
      <div className="flex items-center justify-between gap-3 px-3 pb-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-1">
          <Toggle checked={compare} onCheckedChange={onCompareChange} label="Compare two answers" />
          <p className="hidden text-[12px] text-ink-3 xl:block">
            <Keycap>Enter</Keycap> to send · <Keycap>Shift</Keycap> <Keycap>Enter</Keycap> new line
            {busy && (
              <>
                {" "}
                · <Keycap>Esc</Keycap> to stop
              </>
            )}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {near && <span className={value.length >= MAX_QUESTION ? "text-[12px] text-alert" : "text-[12px] text-ink-3"}>{MAX_QUESTION - value.length} left</span>}
          {busy ? (
            <Button type="submit" tone="pen" size="sm" aria-label="Stop the answer">
              <StopIcon className="size-4" />
              Stop
            </Button>
          ) : (
            <Button type="submit" tone="ink" size="sm" disabled={empty} aria-label="Send question">
              <SendIcon className="size-4" />
              Ask
            </Button>
          )}
        </div>
      </div>
    </form>
  );
}
