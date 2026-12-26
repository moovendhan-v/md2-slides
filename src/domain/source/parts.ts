/**
 * A document of md2docs or Md2Magic can have slides in it, in blocks of ```md2slides. Here only those are edited:
 * `slidesIn` takes them out as one deck, `putSlides` puts them back and leaves every other line as it is.
 */

interface Block {
  /** Lines of the fence itself, counted from 0. */
  open: number;
  close: number;
  marks: string;
  language: string;
  name: string;
  source: string;
}

const FENCE = /^ {0,3}(`{3,}|~{3,})[ \t]*([^\s`]*)[^`]*$/;
const HEADING = /^ {0,3}#{1,6}[ \t]+(.+?)(?:[ \t]+#+)?[ \t]*$/;
const FRONT = /^\uFEFF?---[ \t]*\n([\s\S]*?)\n(?:---|\.\.\.)[ \t]*(?:\n|$)/;
/** Between two blocks, so that each slide finds its way back. */
const MARKER = /^[ \t]*<!-- slides (\d+)(?:: .*)? -->[ \t]*$/;

function blocksOf(text: string): Block[] {
  if (/^app[ \t]*:[ \t]*["']?md2slides/im.test(FRONT.exec(text)?.[1] ?? "")) return [];
  const lines = text.split("\n");
  const out: Block[] = [];
  let name = "";
  for (let i = 0; i < lines.length; i++) {
    const [, marks, language] = FENCE.exec(lines[i]) ?? [];
    if (!marks) {
      name = HEADING.exec(lines[i])?.[1] ?? name;
      continue;
    }
    const end = new RegExp(`^ {0,3}${marks[0]}{${marks.length},}[ \\t]*$`);
    let close = i + 1;
    while (close < lines.length && !end.test(lines[close])) close++;
    if (/^(md2)?slides$/i.test(language)) out.push({ open: i, close, marks, language, name: name.replace(/--+>?/g, "-"), source: lines.slice(i + 1, close).join("\n") });
    i = close;
  }
  return out;
}

const unix = (text: string) => text.replace(/\r\n/g, "\n");

/** The slides of a document as one deck, or null when it has none and is a deck itself. */
export function slidesIn(text: string): string | null {
  const blocks = blocksOf(unix(text));
  if (!blocks.length) return null;
  return blocks.map((b, i) => (i ? `\n\n---\n\n<!-- slides ${i + 1}: ${b.name} -->\n\n` : "") + b.source.trim()).join("") + "\n";
}

/** The deck in its pieces again: one for each block. */
function piecesOf(deck: string, count: number): string[] {
  const pieces: string[][] = [[]];
  for (const line of unix(deck).split("\n")) {
    const n = Number(MARKER.exec(line)?.[1] ?? 0);
    if (n && n <= count) {
      if (n !== pieces.length + 1) break;
      const before = pieces.at(-1)!;
      while (before.length && !before.at(-1)!.trim()) before.pop();
      if (/^---[ \t]*$/.test(before.at(-1) ?? "")) before.pop();
      pieces.push([]);
    } else pieces.at(-1)!.push(line);
  }
  if (pieces.length !== count) throw new Error(`This file has slides in ${count} places. Keep the lines “<!-- slides 2 … -->” in order, so that each slide finds its place.`);
  return pieces.map((p) => p.join("\n").trim());
}

/** The document with these slides in place of its own. Null when it has none. */
export function putSlides(text: string, deck: string): string | null {
  const own = unix(text);
  const blocks = blocksOf(own);
  if (!blocks.length) return null;
  const pieces = piecesOf(deck, blocks.length);
  const lines = own.split("\n");
  for (let i = blocks.length - 1; i >= 0; i--) {
    const { open, close, marks, language, source } = blocks[i];
    if (pieces[i] === source.trim()) continue;
    // Code on a slide must not end the block.
    const longest = Math.max(0, ...[...pieces[i].matchAll(/^ {0,3}(`{3,}|~{3,})/gm)].filter((m) => m[1][0] === marks[0]).map((m) => m[1].length));
    const fence = longest < marks.length ? marks : marks[0].repeat(longest + 1);
    lines.splice(open, close - open + 1, `${fence}${language}`, ...pieces[i].split("\n"), fence);
  }
  const out = lines.join("\n");
  return text.includes("\r\n") ? out.replace(/\n/g, "\r\n") : out;
}
