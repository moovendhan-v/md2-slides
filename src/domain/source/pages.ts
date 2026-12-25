import type { Block, Deck, Slide } from "@/engine/types";
import { listStart } from "@/domain/deck/queries";
import { commentsAbove } from "./comments";
import { setDirective } from "./directives";
import { segmentSlide } from "./outline";
import { moveSlideAt } from "./outline-edit";

/**
 * A slide that is too long is shown as several pages (`domain/deck/paginate`). To move one of them, or
 * to give it a transition of its own, the pages are first written as slides: a `---` between them, and
 * the title and settings of the long slide repeated, so they look as they did.
 */

/** Where in the text a page after the first starts, and what has to close and reopen a block cut in two. */
interface Cut {
  at: number;
  close: string[];
  open: string[];
  /** The number a numbered list goes on with. */
  number?: number;
}

/** Rows of a list, table or terminal are the lines that are not empty. */
function rowLine(L: string[], first: number, row: number): number {
  let k = -1;
  for (let i = first; i < L.length; i++) if (L[i].trim() && ++k === row) return i;
  return -1;
}

/** `{2,4-5|7}` of a code block whose first `by` lines are gone. */
const shiftLines = (head: string, by: number) =>
  head.replace(/\s*\{([\d,\s|-]+)\}/, (_, spec: string) => {
    const steps = spec.split("|").map((step) =>
      step
        .split(",")
        .map((r) => r.split("-").map((n) => +n - by))
        .filter((r) => r[r.length - 1] > 0)
        .map((r) => r.map((n) => Math.max(1, n)).join("-"))
        .join(","),
    );
    return steps.some(Boolean) ? ` {${steps.filter(Boolean).join("|")}}` : "";
  });

function cutAt(L: string[], b: Block | undefined): Cut | null {
  if (!b) return null;
  const whole = { at: commentsAbove(L, b.line), close: [], open: [] };
  const row = b.codeOffset ?? b.rowOffset ?? 0;
  if (!b.source || !row) return whole;
  // Code taken from another file is one line here.
  if (b.imported) return null;
  const head = L[b.line];
  const indent = head.match(/^\s*/)![0];
  if (b.type === "code") return { at: b.line + 1 + row, close: [`${indent}\`\`\``], open: [shiftLines(head, row)] };
  if (b.type === "table") {
    const rule = /^[|:\-\s]+$/.test(L[b.line + 1] ?? "") ? 2 : 1;
    return { at: b.line + rule + row, close: [], open: L.slice(b.line, b.line + rule) };
  }
  if (!/^\s*:::/.test(head)) return { at: b.line + row, close: [], open: [], number: b.args?.style === "number" ? listStart(b.source) + row : undefined };
  const at = rowLine(L, b.line + 1, row);
  return at < 0 ? null : { at, close: [`${indent}:::`], open: [head] };
}

/** The pages of the slide shown at `i`: where they start in `deck.slides`, and how many there are. */
export function pagesOf(deck: Deck, i: number): { from: number; count: number } {
  const s = deck.slides[i];
  return { from: i - (s?.part ?? 0), count: s?.parts ?? 1 };
}

const cuts = (L: string[], pages: Slide[]) => pages.slice(1).map((p) => cutAt(L, p.groups.find((g) => g.length)?.[0]));

/** Can the pages of the slide at `i` be slides of their own? Not those that come from another file. */
export function canSeparate(src: string | string[], deck: Deck, i: number): boolean {
  const { from, count } = pagesOf(deck, i);
  if (deck.slides[i]?.imported) return false;
  return count < 2 || cuts(typeof src === "string" ? src.split("\n") : src, deck.slides.slice(from, from + count)).every(Boolean);
}

const trim = (lines: string[]) => {
  const a = lines.findIndex((l) => l.trim());
  return a < 0 ? [] : lines.slice(a, lines.findLastIndex((l) => l.trim()) + 1);
};

interface Separated {
  src: string;
  /** Line each slide of the deck now starts on, by its place in `deck.slides`. */
  lines: number[];
}

/**
 * Write the pages of the slide at `i` as slides. `show` lays a text out again: a page that would now be
 * split once more (a line longer than it was) is told to stay one.
 */
export function separatePages({ src, lines }: Separated, deck: Deck, i: number, show: (src: string) => Deck): Separated {
  const { from, count } = pagesOf(deck, i);
  const L = src.split("\n");
  // `deck` may be from before other slides were changed.
  const by = lines[from] - deck.slides[from].startLine;
  const move = (b: Block): Block => ({ ...b, line: b.line + by });
  const pages = deck.slides.slice(from, from + count).map((p) => ({ ...p, startLine: p.startLine + by, titleLine: p.titleLine + by, groups: p.groups.map((g) => g.map(move)) }));
  const found = cuts(L, pages);
  if (count < 2 || pages[0].imported || !found.every((c): c is Cut => !!c)) return { src, lines };

  const start = pages[0].startLine;
  const next = L.findIndex((l, n) => n > found[found.length - 1].at && l.trim() === "---" && lines.includes(n + 1));
  const end = next < 0 ? L.length : next;
  const parts = segmentSlide(L.slice(start, end)).map((s) => ({ ...s, start: s.start + start, end: s.end + start }));
  // Notes are read to the end of the slide, but belong to its first page.
  const notes = parts.find((s) => s.kind === "notes");
  const settings = parts.filter((s) => s.kind === "directive");
  const title = pages[0].title ? pages[0].titleLine : -1;

  const written = pages.map((_, k) => {
    const [a, b] = [k ? found[k - 1].at : start, found[k]?.at ?? notes?.start ?? end];
    const within = (n: number) => n >= a && n < b;
    return [
      ...settings.filter((s) => !within(s.start)).flatMap((s) => s.lines),
      ...(title >= 0 && !within(title) ? [L[title]] : []),
      ...(k ? ["", ...found[k - 1].open] : []),
      ...trim(k && found[k - 1].number ? [L[a].replace(/\d+/, `${found[k - 1].number}`), ...L.slice(a + 1, b)] : L.slice(a, b)),
      ...(found[k]?.close ?? []),
      ...(k || !notes ? [] : ["", ...trim(notes.lines)]),
    ];
  });

  const out = L.slice(0, start);
  const starts = written.map((w, k) => {
    if (k) out.push("---");
    const at = out.length;
    out.push(...(k || start ? [""] : []), ...w, "");
    return at;
  });
  const grown = out.length - end;
  let text = [...out, ...L.slice(end)].join("\n");
  const now = lines.map((n, k) => (k >= from && k < from + count ? starts[k - from] : n >= end ? n + grown : n));

  const again = show(text).slides.filter((s) => s.part === 0 && (s.parts ?? 1) > 1 && starts.includes(s.startLine));
  for (const s of again.reverse()) {
    const before = text.split("\n").length;
    text = setDirective(text, s, "split", "false");
    const more = text.split("\n").length - before;
    now.forEach((n, k) => n > s.startLine && (now[k] += more));
  }
  return { src: text, lines: now };
}

export const authored = (src: string, deck: Deck): Separated => ({ src, lines: deck.slides.map((s) => s.startLine) });

/**
 * Move the page shown at `from` to the place of the one at `to`. Long slides are only separated where
 * they have to be: the one the page is taken out of, and the one it is put into the middle of.
 */
export function movePage(src: string, deck: Deck, from: number, to: number, show: (src: string) => Deck): { src: string; line: number; separated: boolean } | null {
  const [a, b] = [deck.slides[from], deck.slides[to]];
  if (!a || !b || from === to) return null;
  let at = authored(src, deck);
  const last = (b.parts ?? 1) - 1;
  const inside = a.sourceIndex !== b.sourceIndex && (b.part ?? 0) !== (to > from ? last : 0);
  // From the end, though lines are kept up to date either way.
  for (const i of [...new Set([(a.parts ?? 1) > 1 ? from : -1, inside ? to : -1])].filter((x) => x >= 0).sort((x, y) => y - x)) at = separatePages(at, deck, i, show);
  if (at.lines[from] === at.lines[to]) return null;
  const moved = moveSlideAt(at.src, at.lines[from], at.lines[to]);
  return moved.src === src ? null : { ...moved, separated: at.src !== src };
}
