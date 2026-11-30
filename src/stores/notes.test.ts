import { notes, useNotes } from "./notes";

beforeEach(() => {
  vi.useFakeTimers();
  useNotes.setState({ slips: [] });
});
afterEach(() => vi.useRealTimers());

describe("notes", () => {
  it("returns an id the caller can use to take the slip down early", () => {
    const id = notes.say("Saved");
    expect(useNotes.getState().slips.map((s) => s.id)).toEqual([id]);
    notes.drop(id);
    expect(useNotes.getState().slips).toEqual([]);
  });

  it("removes a slip by itself after its lifetime, and errors stay longer than plain notes", () => {
    notes.say("plain");
    notes.alert("trouble");
    vi.advanceTimersByTime(5100);
    expect(useNotes.getState().slips.map((s) => s.text)).toEqual(["trouble"]);
    vi.advanceTimersByTime(2000);
    expect(useNotes.getState().slips).toEqual([]);
  });

  it("keeps only the newest few so a burst cannot bury the page", () => {
    for (let i = 0; i < 9; i++) notes.say(`n${i}`);
    const texts = useNotes.getState().slips.map((s) => s.text);
    expect(texts.length).toBeLessThanOrEqual(4);
    expect(texts.at(-1)).toBe("n8");
  });

  it("carries an action, such as Undo, and honours a custom lifetime", () => {
    const run = vi.fn();
    notes.say("Deleted", { lifetime: 6000, action: { label: "Undo", run } });
    vi.advanceTimersByTime(5900);
    expect(useNotes.getState().slips[0].action?.label).toBe("Undo");
    useNotes.getState().slips[0].action!.run();
    expect(run).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(200);
    expect(useNotes.getState().slips).toEqual([]);
  });

  it("tags tone so the right styling and live-region role are used", () => {
    notes.good("ok");
    notes.alert("bad");
    expect(useNotes.getState().slips.map((s) => s.tone)).toEqual(["good", "alert"]);
  });
});
