import { redirect } from "next/navigation";
import { Masthead } from "@/components/desk/masthead";
import { Providers } from "@/components/providers";
import { currentReader } from "@/lib/db/server";

export default async function DeskLayout({ children }: { children: React.ReactNode }) {
  // The proxy already redirects, but a layout must not assume it ran.
  const reader = await currentReader();
  if (!reader) redirect("/sign-in");

  return (
    <Providers>
      <div className="mx-auto min-h-dvh max-w-6xl px-4 sm:px-8">
        <a href="#reading" className="sr-only print:hidden rounded-[3px] bg-ink px-3 py-2 text-sm text-paper focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50">
          Skip to the content
        </a>
        <Masthead email={reader.email} />
        <main id="reading" tabIndex={-1} className="py-8 outline-none sm:py-10">
          {children}
        </main>
      </div>
    </Providers>
  );
}
