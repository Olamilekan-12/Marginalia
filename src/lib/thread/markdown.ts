/**
 * A small markdown reader for model output. It produces data, never HTML, so rendering is plain React
 * text nodes and there is nothing to inject into. It is also built for text that is still arriving:
 * an unclosed code fence or an unfinished **bold** simply stays literal until its closer shows up.
 * Deliberately unsupported: links, images and raw HTML. They are the risky parts, and answers built
 * from your own documents do not need them.
 */
export type Block =
  | { kind: "paragraph"; text: string }
  | { kind: "heading"; level: 1 | 2 | 3; text: string }
  | { kind: "list"; ordered: boolean; items: string[] }
  | { kind: "quote"; text: string }
  | { kind: "code"; lang: string; text: string; closed: boolean };

const FENCE = /^```([\w+-]*)\s*$/;
const HEADING = /^(#{1,3})\s+(.+?)\s*#*$/;
const BULLET = /^\s{0,3}[-*+]\s+(.*)$/;
const NUMBERED = /^\s{0,3}\d{1,3}[.)]\s+(.*)$/;
const QUOTE = /^>\s?(.*)$/;

export function parseBlocks(source: string): Block[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) blocks.push({ kind: "paragraph", text: para.join(" ").replace(/\s+/g, " ").trim() });
    para = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    const fence = line.match(FENCE);
    if (fence) {
      flush();
      const body: string[] = [];
      let closed = false;
      for (i++; i < lines.length; i++) {
        if (FENCE.test(lines[i]) && lines[i].trim() === "```") {
          closed = true;
          break;
        }
        body.push(lines[i]);
      }
      blocks.push({ kind: "code", lang: fence[1], text: body.join("\n"), closed });
      continue;
    }

    if (!line.trim()) {
      flush();
      continue;
    }

    const heading = line.match(HEADING);
    if (heading) {
      flush();
      blocks.push({ kind: "heading", level: heading[1].length as 1 | 2 | 3, text: heading[2] });
      continue;
    }

    const bullet = line.match(BULLET);
    const numbered = bullet ? null : line.match(NUMBERED);
    if (bullet || numbered) {
      flush();
      const ordered = Boolean(numbered);
      const text = (bullet ?? numbered)![1];
      const last = blocks[blocks.length - 1];
      if (last?.kind === "list" && last.ordered === ordered) last.items.push(text);
      else blocks.push({ kind: "list", ordered, items: [text] });
      continue;
    }

    const quote = line.match(QUOTE);
    if (quote) {
      flush();
      const last = blocks[blocks.length - 1];
      if (last?.kind === "quote") last.text += ` ${quote[1]}`;
      else blocks.push({ kind: "quote", text: quote[1] });
      continue;
    }

    // An indented line straight after a list item continues that item.
    const last = blocks[blocks.length - 1];
    if (/^\s{2,}\S/.test(line) && last?.kind === "list" && !para.length) {
      last.items[last.items.length - 1] += ` ${line.trim()}`;
      continue;
    }
    para.push(line.trim());
  }
  flush();
  return blocks;
}

export type Inline = { kind: "text" | "strong" | "em" | "code"; text: string };

// Only CLOSED pairs match. `_` needs word boundaries so snake_case stays snake_case.
const INLINE = /(`[^`\n]+`)|(\*\*[^*\n]+?\*\*)|((?<!\*)\*[^*\s][^*\n]*?\*(?!\*))|((?<![A-Za-z0-9])_[^_\s][^_\n]*?_(?![A-Za-z0-9]))/g;

export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  let cursor = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > cursor) out.push({ kind: "text", text: text.slice(cursor, m.index) });
    const token = m[0];
    if (m[1]) out.push({ kind: "code", text: token.slice(1, -1) });
    else if (m[2]) out.push({ kind: "strong", text: token.slice(2, -2) });
    else out.push({ kind: "em", text: token.slice(1, -1) });
    cursor = m.index + token.length;
  }
  if (cursor < text.length) out.push({ kind: "text", text: text.slice(cursor) });
  return out;
}
