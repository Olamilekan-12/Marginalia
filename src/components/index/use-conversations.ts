"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { create } from "zustand";
import { createConversation, deleteConversation, pinConversation, renameConversation } from "@/app/(desk)/desk/actions";
import { browserDb } from "@/lib/db/browser";
import type { ConversationRow } from "@/lib/desk/conversations";
import { listConversations } from "@/lib/desk/queries";
import { valueOrThrow } from "@/lib/outcome";
import { notes } from "@/stores/notes";

export const conversationsKey = ["conversations"] as const;
const UNDO_WINDOW = 6000;

/** Conversations waiting out their undo window. They are hidden from the list but not yet deleted. */
const useRemoving = create<{ ids: ReadonlySet<string>; set: (id: string, on: boolean) => void }>()((set) => ({
  ids: new Set(),
  set: (id, on) =>
    set((s) => {
      const next = new Set(s.ids);
      if (on) next.add(id);
      else next.delete(id);
      return { ids: next };
    }),
}));
const timers = new Map<string, ReturnType<typeof setTimeout>>();

export function useConversations(initial: ConversationRow[]) {
  const removing = useRemoving((s) => s.ids);
  const query = useQuery({ queryKey: conversationsKey, initialData: initial, queryFn: () => listConversations(browserDb()) });
  return { ...query, rows: query.data.filter((r) => !removing.has(r.id)) };
}

const patchRow = (rows: ConversationRow[] | undefined, id: string, patch: Partial<ConversationRow>) => (rows ?? []).map((r) => (r.id === id ? { ...r, ...patch } : r));

export function useRename(openId: string | null) {
  const qc = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: async ({ id, title }: { id: string; title: string }) => valueOrThrow(await renameConversation(id, title)),
    onMutate: async ({ id, title }) => {
      await qc.cancelQueries({ queryKey: conversationsKey });
      const previous = qc.getQueryData<ConversationRow[]>(conversationsKey);
      qc.setQueryData<ConversationRow[]>(conversationsKey, (rows) => patchRow(rows, id, { title }));
      return { previous };
    },
    onError: (e, _v, ctx) => {
      if (ctx?.previous) qc.setQueryData(conversationsKey, ctx.previous);
      notes.alert(e.message);
    },
    onSuccess: (row) => {
      qc.setQueryData<ConversationRow[]>(conversationsKey, (rows) => patchRow(rows, row.id, row));
      // The open conversation's heading and the tab title are rendered on the server, so ask for them again.
      if (openId === row.id) router.refresh();
    },
  });
}

export function usePin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, pinned }: { id: string; pinned: boolean }) => valueOrThrow(await pinConversation(id, pinned)),
    onMutate: async ({ id, pinned }) => {
      await qc.cancelQueries({ queryKey: conversationsKey });
      const previous = qc.getQueryData<ConversationRow[]>(conversationsKey);
      qc.setQueryData<ConversationRow[]>(conversationsKey, (rows) => patchRow(rows, id, { pinned }));
      return { previous };
    },
    onError: (e, _v, ctx) => {
      if (ctx?.previous) qc.setQueryData(conversationsKey, ctx.previous);
      notes.alert(e.message);
    },
  });
}

export function useCreate() {
  const qc = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: async () => valueOrThrow(await createConversation()),
    onSuccess: (row) => {
      qc.setQueryData<ConversationRow[]>(conversationsKey, (rows) => [row, ...(rows ?? [])]);
      router.push(`/desk/${row.id}`);
    },
    onError: (e) => notes.alert(e.message),
  });
}

/**
 * Delete with a grace period instead of a confirmation dialog: the conversation disappears at once,
 * a note offers Undo for six seconds, and only then is the delete sent. If the tab is closed inside
 * that window the delete is simply never sent, which fails safe: nothing is lost.
 */
export function useRemove(openId: string | null) {
  const qc = useQueryClient();
  const router = useRouter();
  return (row: ConversationRow) => {
    useRemoving.getState().set(row.id, true);
    if (openId === row.id) router.push("/desk");

    const timer = setTimeout(async () => {
      timers.delete(row.id);
      const result = await deleteConversation(row.id);
      if (result.ok) {
        qc.setQueryData<ConversationRow[]>(conversationsKey, (rows) => (rows ?? []).filter((r) => r.id !== row.id));
        useRemoving.getState().set(row.id, false);
      } else {
        useRemoving.getState().set(row.id, false); // it comes back, and the reader is told why
        notes.alert(`"${row.title}" could not be deleted. ${result.message}`);
      }
    }, UNDO_WINDOW);
    timers.set(row.id, timer);

    notes.say(`Deleted "${row.title.length > 36 ? `${row.title.slice(0, 36)}…` : row.title}"`, {
      lifetime: UNDO_WINDOW,
      action: {
        label: "Undo",
        run: () => {
          clearTimeout(timers.get(row.id));
          timers.delete(row.id);
          useRemoving.getState().set(row.id, false);
        },
      },
    });
  };
}
