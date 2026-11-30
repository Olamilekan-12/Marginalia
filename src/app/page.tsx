import Link from "next/link";
import { AnswerSpecimen } from "@/components/landing/answer-specimen";
import { Logo } from "@/components/brand/logo";
import { ModeSwitch } from "@/components/mode-switch";
import { buttonClass } from "@/components/ui/button";
import { currentReader } from "@/lib/db/server";

const steps = [
  { n: "1", title: "Put your reading in", body: "Upload PDFs, notes and text files. They are split into passages you can search and cite." },
  { n: "2", title: "Ask in plain language", body: "Answers stream in as they are written, and you can stop one halfway if it is heading the wrong way." },
  { n: "3", title: "Check the receipts", body: "Every claim carries a number. Open it and the exact passage is highlighted in the original." },
];

export default async function Home() {
  // Who is looking decides where the buttons lead: back to work, or in through the door.
  const reader = await currentReader();
  const link = "text-ink-2 underline decoration-rule-strong underline-offset-[5px] hover:text-ink hover:decoration-pen";
  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col px-5 sm:px-8">
      <header className="flex items-center justify-between py-6">
        <Logo />
        <nav aria-label="Primary" className="flex items-center gap-6 text-[13px]">
          {reader ? (
            <Link href="/library" className={link}>
              Library
            </Link>
          ) : (
            <Link href="/sign-in" className={link}>
              Sign in
            </Link>
          )}
          <ModeSwitch />
        </nav>
      </header>
      <div aria-hidden className="h-[3px] border-y border-ink/80" />

      <main className="grid flex-1 items-center gap-14 py-14 lg:grid-cols-[1.05fr_1fr] lg:gap-20 lg:py-20">
        <section>
          <h1 className="font-serif text-[2.75rem] font-normal leading-[1.04] tracking-[-0.02em] sm:text-[4.25rem]">
            Ask your documents. Keep the{" "}
            <span className="relative inline-block italic">
              receipts.
              <svg aria-hidden viewBox="0 0 220 14" preserveAspectRatio="none" className="absolute -bottom-1.5 left-0 h-3 w-full text-pen">
                <path d="M3 9c26-6 52-7 84-4s58 4 92 0c14-1.7 28-2.2 38-1" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
              </svg>
            </span>
          </h1>
          <p className="mt-8 max-w-md font-serif text-[1.2rem] leading-relaxed text-ink-2">
            Marginalia answers from the papers you upload and points to the exact passage behind every claim, so you can check it instead of trusting it.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-4">
            {reader ? (
              <Link href="/desk" className={buttonClass("ink", "lg")}>
                Open your desk
              </Link>
            ) : (
              <Link href="/sign-up" className={buttonClass("ink", "lg")}>
                Create an account
              </Link>
            )}
            <Link href="#how" className={buttonClass("plain")}>
              See how it works
            </Link>
          </div>
        </section>

        <AnswerSpecimen />
      </main>

      <section aria-labelledby="how" className="border-t border-rule py-12">
        <h2 id="how" className="mb-8 font-serif text-[1.75rem] tracking-[-0.01em]">
          How it works
        </h2>
        <ol className="divide-y divide-rule border-y border-rule">
          {steps.map((s) => (
            <li key={s.n} className="grid items-baseline gap-x-8 gap-y-1 py-6 sm:grid-cols-[4rem_16rem_1fr]">
              <span aria-hidden className="font-serif text-5xl leading-none text-pen">
                {s.n}
              </span>
              <h3 className="font-serif text-[1.35rem] leading-snug">{s.title}</h3>
              <p className="max-w-lg text-[15px] leading-relaxed text-ink-2">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-rule py-6 text-[13px] text-ink-3">
        <span>A portfolio project.</span>
        <span className="flex items-center gap-5">
          <Link href="/design" className="hover:text-ink">
            Design system
          </Link>
          <span className="font-mono text-[11px]">Runs on a built-in model, so no API key is needed.</span>
        </span>
      </footer>
    </div>
  );
}
