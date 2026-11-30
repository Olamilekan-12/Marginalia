import { parseBlocks, parseInline } from "./markdown";

describe("parseBlocks", () => {
  it("separates paragraphs on blank lines and joins soft-wrapped lines", () => {
    expect(parseBlocks("First line\nstill first.\n\nSecond paragraph.")).toEqual([
      { kind: "paragraph", text: "First line still first." },
      { kind: "paragraph", text: "Second paragraph." },
    ]);
  });

  it("reads bullet and numbered lists, grouping consecutive items", () => {
    expect(parseBlocks("- one\n- two\n* three")).toEqual([{ kind: "list", ordered: false, items: ["one", "two", "three"] }]);
    expect(parseBlocks("1. first\n2) second")).toEqual([{ kind: "list", ordered: true, items: ["first", "second"] }]);
  });

  it("starts a new list when the kind changes, and ends one at a blank line plus text", () => {
    expect(parseBlocks("- a\n1. b")).toHaveLength(2);
    expect(parseBlocks("- a\n\nthen prose")).toEqual([
      { kind: "list", ordered: false, items: ["a"] },
      { kind: "paragraph", text: "then prose" },
    ]);
  });

  it("folds an indented continuation line into the item above", () => {
    expect(parseBlocks("- a long item\n  that continues")).toEqual([{ kind: "list", ordered: false, items: ["a long item that continues"] }]);
  });

  it("reads headings up to level three and block quotes", () => {
    expect(parseBlocks("# One\n## Two\n### Three\n#### Four")[3]).toEqual({ kind: "paragraph", text: "#### Four" });
    expect(parseBlocks("## Findings")[0]).toEqual({ kind: "heading", level: 2, text: "Findings" });
    expect(parseBlocks("> quoted\n> more")).toEqual([{ kind: "quote", text: "quoted more" }]);
  });

  it("reads fenced code verbatim, including blank lines and markdown inside", () => {
    expect(parseBlocks("```ts\nconst a = 1;\n\n- not a list\n```")).toEqual([{ kind: "code", lang: "ts", text: "const a = 1;\n\n- not a list", closed: true }]);
  });

  describe("text that is still arriving", () => {
    it("keeps an unclosed code fence open instead of swallowing nothing or crashing", () => {
      expect(parseBlocks("Intro\n\n```py\nprint(1)")).toEqual([
        { kind: "paragraph", text: "Intro" },
        { kind: "code", lang: "py", text: "print(1)", closed: false },
      ]);
    });
    it("is stable at every prefix of a real answer: it never throws and never loses the words", () => {
      const full = "3 passages speak to this.\n\n- According to **Report**, the effect held [1].\n- It adds that doses rose [2].\n\nAsk more.";
      for (let i = 0; i <= full.length; i++) {
        const blocks = parseBlocks(full.slice(0, i));
        const flat = blocks.map((b) => (b.kind === "list" ? b.items.join(" ") : "text" in b ? b.text : "")).join(" ");
        // every word typed so far survives, in order (markdown markers aside)
        const typed = full.slice(0, i).replace(/^- /gm, "").split(/\s+/).filter(Boolean).join(" ");
        expect(flat.split(/\s+/).filter(Boolean).join(" ")).toBe(typed);
      }
    });
    it("handles empty and whitespace-only input", () => {
      expect(parseBlocks("")).toEqual([]);
      expect(parseBlocks("  \n\n \n")).toEqual([]);
    });
  });

  it("treats HTML and links as plain text: nothing here can become markup", () => {
    const blocks = parseBlocks('<script>alert(1)</script>\n\n[click](javascript:alert(1))\n\n![x](http://evil/x.png)');
    expect(blocks.every((b) => b.kind === "paragraph")).toBe(true);
    expect(blocks.map((b) => (b as { text: string }).text)).toEqual(["<script>alert(1)</script>", "[click](javascript:alert(1))", "![x](http://evil/x.png)"]);
  });
});

describe("parseInline", () => {
  it("reads strong, emphasis and code", () => {
    expect(parseInline("a **b** c *d* e `f` g")).toEqual([
      { kind: "text", text: "a " },
      { kind: "strong", text: "b" },
      { kind: "text", text: " c " },
      { kind: "em", text: "d" },
      { kind: "text", text: " e " },
      { kind: "code", text: "f" },
      { kind: "text", text: " g" },
    ]);
  });
  it("leaves unfinished markers literal until they close, which is what streaming needs", () => {
    expect(parseInline("start **bold so far")).toEqual([{ kind: "text", text: "start **bold so far" }]);
    expect(parseInline("a `code so far")).toEqual([{ kind: "text", text: "a `code so far" }]);
    expect(parseInline("a *em so far")).toEqual([{ kind: "text", text: "a *em so far" }]);
  });
  it("does not mistake snake_case or arithmetic for emphasis", () => {
    expect(parseInline("use my_var_name here")).toEqual([{ kind: "text", text: "use my_var_name here" }]);
    expect(parseInline("2 * 3 * 4")).toEqual([{ kind: "text", text: "2 * 3 * 4" }]);
  });
  it("keeps markdown characters inside code verbatim", () => {
    expect(parseInline("`**not bold**`")).toEqual([{ kind: "code", text: "**not bold**" }]);
  });
  it("round-trips: joining the pieces reproduces the text without its markers", () => {
    const text = "According to **Veldrin report**, a *small* effect (`p<0.05`) held.";
    expect(parseInline(text).map((p) => p.text).join("")).toBe("According to Veldrin report, a small effect (p<0.05) held.");
  });
});
