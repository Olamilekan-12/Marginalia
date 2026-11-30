import type { Metadata } from "next";
import { AccessForm } from "@/components/access/access-form";
import { safeBack } from "@/lib/auth/credentials";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ back?: string; link?: string }> }) {
  const { back, link } = await searchParams;
  return (
    <>
      <h1 className="font-serif text-[2rem] leading-tight tracking-[-0.01em]">Open your notebook</h1>
      <p className="mb-8 mt-2 font-serif text-[1.05rem] text-ink-2">Pick up where your reading left off.</p>
      {link === "expired" && (
        <p role="alert" className="mb-6 border-l-2 border-caution pl-3 text-[14px] text-caution">
          That confirmation link has expired or was already used. Sign in, or start again.
        </p>
      )}
      <AccessForm mode="sign-in" back={back ? safeBack(back) : undefined} />
    </>
  );
}
