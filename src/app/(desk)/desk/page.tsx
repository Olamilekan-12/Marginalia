import type { Metadata } from "next";
import { StartPane } from "@/components/index/start-pane";

export const metadata: Metadata = { title: "Conversations" };

export default function ConversationsPage() {
  return <StartPane />;
}
