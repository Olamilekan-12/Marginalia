import { createDecoder, encodeEvent, type AskEvent } from "./protocol";

const sample: AskEvent[] = [
  { type: "accepted", userMessageId: "u" },
  { type: "writing", assistantMessageIds: ["a", "b"] },
  { type: "searching" },
  { type: "delta", text: "Hello [1]" },
  { type: "cite", source: { n: 1, passageId: "p", title: "T", page: 2, quote: "q" } },
  { type: "delta", text: "Lane two", lane: 1 },
  { type: "error", message: "One lane broke", lane: 0 },
  { type: "done", status: "complete" },
];

describe("protocol", () => {
  it("round-trips events through encode and decode", () => {
    const decode = createDecoder();
    expect(decode(sample.map(encodeEvent).join(""))).toEqual(sample);
  });

  it("survives chunks split anywhere, including mid-line and mid-character-sequence", () => {
    const stream = sample.map(encodeEvent).join("");
    for (let size = 1; size <= 9; size++) {
      const decode = createDecoder();
      const got: AskEvent[] = [];
      for (let i = 0; i < stream.length; i += size) got.push(...decode(stream.slice(i, i + size)));
      expect(got).toEqual(sample);
    }
  });

  it("holds a partial line until its newline arrives", () => {
    const decode = createDecoder();
    expect(decode('{"type":"searc')).toEqual([]);
    expect(decode('hing"}')).toEqual([]);
    expect(decode("\n")).toEqual([{ type: "searching" }]);
  });

  it("drops damaged and unknown lines without losing the good ones around them", () => {
    const decode = createDecoder();
    const out = decode(`{"type":"searching"}\nnot json at all\n{"type":"mystery"}\n[1,2]\nnull\n\n${encodeEvent({ type: "done", status: "stopped" })}`);
    expect(out).toEqual([{ type: "searching" }, { type: "done", status: "stopped" }]);
  });

  it("keeps text intact when it contains newlines, quotes, and markers", () => {
    const e: AskEvent = { type: "delta", text: 'Line one\n\n- "quoted" [2]\n' };
    expect(createDecoder()(encodeEvent(e))).toEqual([e]);
  });
});
