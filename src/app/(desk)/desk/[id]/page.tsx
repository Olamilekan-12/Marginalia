import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ThreadShell } from "@/components/thread/thread-shell";
import { serverDb } from "@/lib/db/server";
import { loadThread } from "@/lib/desk/queries";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return { title: "Conversation" };
  const { data } = await (await serverDb()).from("conversations").select("title").eq("id", id).maybeSingle();
  return { title: data?.title ?? "Conversation" };
}

export default async function ConversationPage({ params }: Props) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const thread = await loadThread(await serverDb(), id);
  // Not found covers both "never existed" and "belongs to someone else": the page cannot tell them apart, by design.
  if (!thread) notFound();
  return <ThreadShell thread={thread} />;
}
