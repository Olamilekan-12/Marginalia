import { ConversationIndex } from "@/components/index/conversation-index";
import { DeskFrame } from "@/components/desk/desk-frame";
import { serverDb } from "@/lib/db/server";
import { listConversations } from "@/lib/desk/queries";

export default async function ConversationsLayout({ children }: { children: React.ReactNode }) {
  const initial = await listConversations(await serverDb());
  return <DeskFrame index={<ConversationIndex initial={initial} />}>{children}</DeskFrame>;
}
