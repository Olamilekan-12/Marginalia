"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { SECTIONS } from "@/config/sections";
import { cx } from "@/lib/cx";
import { ReaderMenu } from "./reader-menu";

/** A journal masthead: the name on the left, the sections as underlined tabs, the reader on the right, a double rule below. */
export function Masthead({ email }: { email: string }) {
  const pathname = usePathname();
  return (
    <header className="print:hidden">
      <div className="flex items-center justify-between gap-6 py-4">
        <Link href="/desk" aria-label="Marginalia desk">
          <Logo />
        </Link>
        <nav aria-label="Sections" className="hidden items-center gap-7 sm:flex">
          {SECTIONS.map((s) => {
            const active = pathname === s.match || pathname.startsWith(`${s.match}/`);
            return (
              <Link key={s.href} href={s.href} aria-current={active ? "page" : undefined} className={cx("border-b-2 pb-1 text-[15px] transition-colors", active ? "border-pen text-ink" : "border-transparent text-ink-2 hover:text-ink")}>
                {s.label}
              </Link>
            );
          })}
        </nav>
        <ReaderMenu email={email} />
      </div>
      <nav aria-label="Sections" className="flex gap-6 pb-2 sm:hidden">
        {SECTIONS.map((s) => {
          const active = pathname === s.match || pathname.startsWith(`${s.match}/`);
          return (
            <Link key={s.href} href={s.href} aria-current={active ? "page" : undefined} className={cx("border-b-2 pb-1 text-[15px]", active ? "border-pen text-ink" : "border-transparent text-ink-2")}>
              {s.label}
            </Link>
          );
        })}
      </nav>
      <div aria-hidden className="h-[3px] border-y border-ink/80" />
    </header>
  );
}
