import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { ModeSwitch } from "@/components/mode-switch";

/** The access pages are one sheet of notebook paper: a pen-red margin rule down the left, text beside it. */
export default function AccessLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col px-5 sm:px-8">
      <header className="flex items-center justify-between py-6">
        <Link href="/" aria-label="Marginalia home">
          <Logo />
        </Link>
        <ModeSwitch />
      </header>
      <div aria-hidden className="h-[3px] border-y border-ink/80" />
      <main className="flex flex-1 items-start justify-center py-12 sm:py-20">
        <div className="relative w-full max-w-md rounded-[4px] border border-rule-strong bg-card py-10 pl-14 pr-8 shadow-[6px_6px_0_0_var(--paper-2)] sm:pl-16 sm:pr-10">
          <span aria-hidden className="absolute inset-y-0 left-9 w-px bg-pen/70 sm:left-11" />
          <span aria-hidden className="absolute inset-y-0 left-[2.4rem] w-px bg-pen/25 sm:left-[2.9rem]" />
          {children}
        </div>
      </main>
    </div>
  );
}
