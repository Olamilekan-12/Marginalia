import type { Metadata } from "next";
import { AccessForm } from "@/components/access/access-form";

export const metadata: Metadata = { title: "Start a notebook" };

export default function SignUpPage() {
  return (
    <>
      <h1 className="font-serif text-[2rem] leading-tight tracking-[-0.01em]">Start a notebook</h1>
      <p className="mb-8 mt-2 font-serif text-[1.05rem] text-ink-2">One place for the papers you are reading and the questions you have about them.</p>
      <AccessForm mode="sign-up" />
    </>
  );
}
