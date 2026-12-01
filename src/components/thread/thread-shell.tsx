"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { conversationsKey } from "@/components/index/use-conversations";
import { keepAnswer, discardComparison } from "@/app/(desk)/desk/actions";
import { createReport } from "@/app/(desk)/reports/actions";
import { isBusy, writtenLength } from "@/lib/ask/live";
import { notes } from "@/stores/notes";
import type { Thread } from "@/lib/desk/queries";
import { Composer } from "./composer";
import { LiveTurn } from "./live-turn";
import { ThreadView } from "./thread-view";
import { useAsk } from "./use-ask";

const NEAR_BOTTOM = 160;
const SETTLE_TRIES = 6;

/**
 * Owns the conversation on screen: the saved thread from the server, the turn being written right
 * now, and the composer. When an answer ends the page refreshes to fetch the saved copy, and the live
 * turn steps aside as soon as the server's copy arrives.
 */
export function ThreadShell({ thread }: { thread: Thread }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { live, ask, stop, reset } = useAsk(thread.id);
  const [draft, setDraft] = useState("");
  const [compare, setCompare] = useState(false);
  const [deciding, startDeciding] = useTransition();
  const [makingReport, startReport] = useTransition();
  const tries = useRef(0);
  const follow = useRef(true);
  const end = useRef<HTMLDivElement>(null);

  // A saved copy only counts once it is final. A row still marked "streaming" is the server mid-write.
  const finalIds = [...thread.messages, ...thread.comparisons.flatMap((c) => c.answers)].filter((m) => m.status !== "streaming").map((m) => m.id);
  const saved = new Set(finalIds);
  const busy = isBusy(live);
  const ids = live.assistantIds;
  const allSaved = ids.length > 0 && ids.every((id) => saved.has(id));
  const waitingForSaved = (live.phase === "finishing" || (live.phase === "failed" && ids.length > 0)) && !allSaved;
  const retrying = live.retryOf;
  const showQuestion = live.phase !== "idle" && !retrying && !(live.userMessageId && saved.has(live.userMessageId));
  const showAnswer = live.phase !== "idle" && !allSaved && !(live.phase === "failed" && ids.length === 0);
  const preAcceptFailure = live.phase === "failed" && ids.length === 0;
  const pending = thread.comparisons.length > 0;
  const written = writtenLength(live);

  // Fetch the saved copy when the turn ends, and again shortly after if the server was still finishing its write.
  useEffect(() => {
    if (!waitingForSaved) {
      tries.current = 0;
      return;
    }
    const timer = setTimeout(
      () => {
        if (tries.current++ >= SETTLE_TRIES) return reset();
        router.refresh();
      },
      tries.current === 0 ? 150 : 900,
    );
    return () => clearTimeout(timer);
  }, [waitingForSaved, thread, router, reset]);

  // Once the saved answer is on screen the live turn is redundant.
  useEffect(() => {
    if ((live.phase === "finishing" || live.phase === "failed") && allSaved) reset();
  });

  useEffect(() => {
    const onScroll = () => {
      const gap = document.documentElement.scrollHeight - (window.scrollY + window.innerHeight);
      follow.current = gap < NEAR_BOTTOM;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Keep the newest words in view, unless the reader has scrolled up to re-read something.
  useEffect(() => {
    if (live.phase !== "idle" && follow.current) end.current?.scrollIntoView({ block: "end" });
  }, [live.phase, written]);

  async function send(question: string, retryOf?: string) {
    follow.current = true;
    if (!retryOf) setDraft("");
    const result = await ask(question, { retryOf, compare });
    if (result === "rejected" && !retryOf) setDraft((d) => d || question);
    if (result !== "busy") {
      router.refresh();
      // The answer may have titled the conversation and moved it to the top, and the index keeps its own copy.
      void queryClient.invalidateQueries({ queryKey: conversationsKey });
    }
  }

  function decide(run: () => ReturnType<typeof keepAnswer>, done: string) {
    startDeciding(async () => {
      const result = await run();
      if (!result.ok) return void notes.alert(result.message);
      notes.say(done);
      router.refresh();
      document.getElementById("question")?.focus();
    });
  }

  function makeReport() {
    startReport(async () => {
      const result = await createReport(thread.id);
      if (!result.ok) return void notes.alert(result.message);
      router.push(`/reports/${result.value.id}`);
    });
  }

  const status =
    live.phase === "searching" ? "Looking through your library" : live.phase === "streaming" ? "Writing the answer" : live.phase === "finishing" ? "Answer finished" : live.phase === "failed" ? "The answer could not be finished" : "";

  return (
    <>
      <ThreadView
        thread={thread}
        replacing={retrying}
        hide={new Set(showAnswer ? ids : [])}
        answering={showAnswer}
        busy={busy || waitingForSaved || deciding}
        onRetry={(id) => send("", id)}
        onKeep={(id) => decide(() => keepAnswer(id), "Answer kept")}
        onDiscard={(id) => decide(() => discardComparison(id), "Both answers discarded")}
        onMakeReport={makeReport}
        makingReport={makingReport}
      />
      {live.phase !== "idle" && showAnswer && (
        <div className="mt-9">
          <LiveTurn live={live} showQuestion={showQuestion} />
        </div>
      )}
      <p role="status" className="sr-only">
        {status}
      </p>
      <div ref={end} className="scroll-mb-40" />
      <div className="pointer-events-none sticky bottom-0 z-10 -mx-1 mt-8 bg-gradient-to-t from-paper from-70% to-transparent px-1 pb-4 pt-8">
        <Composer
          value={draft}
          onChange={setDraft}
          onSend={() => send(draft)}
          onStop={stop}
          busy={busy}
          compare={compare}
          onCompareChange={setCompare}
          paused={pending ? "Keep one of the answers above, or discard both, before asking something new." : undefined}
          notice={preAcceptFailure ? live.notice : undefined}
        />
      </div>
    </>
  );
}
