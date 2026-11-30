export type ConversationRow = { id: string; title: string; pinned: boolean; created_at: string; last_message_at: string };

/** Pinned first, then most recently active. The id is the last tiebreaker so the order never shuffles between renders. */
export function sortConversations<T extends Pick<ConversationRow, "id" | "pinned" | "last_message_at">>(rows: T[]): T[] {
  return [...rows].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.last_message_at.localeCompare(a.last_message_at) || a.id.localeCompare(b.id));
}

export type Grouped = { pinned: ConversationRow[]; recent: ConversationRow[] };

/** Filter by title (case-insensitive, every word must match), then split into the two shelves the index shows. */
export function shelve(rows: ConversationRow[], query: string): Grouped {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matching = sortConversations(rows).filter((r) => words.every((w) => r.title.toLowerCase().includes(w)));
  return { pinned: matching.filter((r) => r.pinned), recent: matching.filter((r) => !r.pinned) };
}

import { z } from "zod";
export const titleSchema = z.string().trim().min(1, "A title cannot be empty").max(120, "Keep it under 120 characters");
