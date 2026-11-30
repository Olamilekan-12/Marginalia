import { create } from "zustand";

export type Tone = "plain" | "good" | "alert";
export type Note = { id: number; text: string; tone: Tone; action?: { label: string; run: () => void }; lifetime: number };
type Say = { tone?: Tone; action?: Note["action"]; lifetime?: number };

type State = { slips: Note[]; add: (text: string, opts?: Say) => number; drop: (id: number) => void };
let counter = 0;

export const useNotes = create<State>()((set, get) => ({
  slips: [],
  add: (text, { tone = "plain", action, lifetime = 5000 } = {}) => {
    const id = ++counter;
    set((s) => ({ slips: [...s.slips.slice(-3), { id, text, tone, action, lifetime }] }));
    setTimeout(() => get().drop(id), lifetime);
    return id;
  },
  drop: (id) => set((s) => ({ slips: s.slips.filter((n) => n.id !== id) })),
}));

/** Call from anywhere: `notes.say("Saved")`. Returns an id so the caller can take the slip down early. */
export const notes = {
  say: (text: string, opts?: Say) => useNotes.getState().add(text, opts),
  good: (text: string, opts?: Say) => useNotes.getState().add(text, { ...opts, tone: "good" }),
  alert: (text: string, opts?: Say) => useNotes.getState().add(text, { lifetime: 7000, ...opts, tone: "alert" }),
  drop: (id: number) => useNotes.getState().drop(id),
};
