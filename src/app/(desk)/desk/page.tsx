import type { Metadata } from "next";
import { signOut } from "@/app/(access)/actions";
import { Button } from "@/components/ui/button";
import { currentReader } from "@/lib/db/server";

export const metadata: Metadata = { title: "Desk" };

// A placeholder so sign-in has somewhere to land. The real desk arrives with the app shell.
export default async function DeskPage() {
  const reader = await currentReader();
  return (
    <main className="mx-auto max-w-2xl px-5 py-24">
      <h1 className="font-serif text-4xl">Your desk is being set up</h1>
      <p className="mt-4 font-serif text-lg text-ink-2">
        Signed in as <span className="font-mono text-[15px] text-ink">{reader?.email}</span>.
      </p>
      <form action={signOut} className="mt-8">
        <Button type="submit" tone="outline">
          Sign out
        </Button>
      </form>
    </main>
  );
}
