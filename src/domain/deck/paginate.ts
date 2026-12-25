import type { Block, Deck, Slide } from "@/engine/types";
import { MEDIA_LAYOUTS } from "./constants";
import type { DeckOptions } from "./look";
import { BLOCK_GAP, blockHeight, contentFrame, headerHeight, type Frame } from "./measure";

/**
 * Split slides whose content would overflow into continuation slides
 * (numbered 1a, 1b, 1c …). Display-only: the Markdown is untouched, and every
 * part keeps its source slide's `startLine` so edits still target the original.
 * Opt out per slide with `<!-- split: false -->`.
 */

/** Headroom kept free on each page; `useFitToSlide` scales any residual overflow. */
const SAFETY = 0.97;
/** Don't start a row-split chunk in less space than this (cqw) — begin a new page instead. */
const MIN_CHUNK_ROOM = 9;
/** Blocks taller than this share of a page may be split across pages. */
const BIG_BLOCK = 0.4;
/** Pages at least this full start a new page for a section that won't fit, rather than splitting it. */
const SECTION_FILL = 0.5;

/** Blocks that can be cut between rows, and how. */
const SPLITTABLE: Partial<Record<Block["type"], { count: (b: Block) => number; slice: (b: Block, from: number, to: number) => Block }>> = {
  // A diagram is one unit: never cut a Mermaid or architecture fence.
  code: { count: (b) => (b.mermaid || b.arch ? 0 : (b.code?.length ?? 0)), slice: (b, f, t) => ({ ...b, code: b.code!.slice(f, t), codeOffset: (b.codeOffset ?? 0) + f }) },
  terminal: { count: (b) => b.rows?.length ?? 0, slice: (b, f, t) => ({ ...b, rows: b.rows!.slice(f, t), rowOffset: (b.rowOffset ?? 0) + f }) },
  list: { count: (b) => b.rows?.length ?? 0, slice: (b, f, t) => ({ ...b, rows: b.rows!.slice(f, t), rowOffset: (b.rowOffset ?? 0) + f }) },
  table: { count: (b) => b.tableRows?.length ?? 0, slice: (b, f, t) => ({ ...b, tableRows: b.tableRows!.slice(f, t), rowOffset: (b.rowOffset ?? 0) + f }) },
};

function canSplitSlide(sl: Slide): boolean {
  if (sl.dir.split === "false" || sl.dir.zoom) return false;
  if (sl.layout.startsWith("custom:") || MEDIA_LAYOUTS.includes(sl.layout)) return false;
  return sl.groups.filter((g) => g.length).length === 1;
}

function titleSize(sl: Slide, o: DeckOptions, blocks: number) {
  if (sl.dir.titleSize) return +sl.dir.titleSize;
  return (blocks > 2 ? 3.4 : 4.2) * o.titleScale;
}

/** Cut an oversized block into row chunks that each fit `room` (first chunk) / `full` (later chunks). */
function chunk(b: Block, h: number, room: number, full: number, f: Frame): Block[] {
  const s = SPLITTABLE[b.type];
  const n = s?.count(b) ?? 0;
  if (!s || n < 2) return [b];
  const perRow = Math.max(0.5, (h - blockHeight(s.slice(b, 0, 0), f.width, f)) / n);
  const fixed = h - perRow * n;
  const out: Block[] = [];
  let from = 0;
  let space = room;
  while (from < n) {
    const fit = Math.max(1, Math.floor((space - fixed) / perRow));
    out.push({ ...s.slice(b, from, Math.min(n, from + fit)), source: b.source ?? b });
    from += fit;
    space = full;
  }
  return out;
}

function pages(sl: Slide, o: DeckOptions, f: Frame): Block[][] {
  const blocks = sl.groups.find((g) => g.length) ?? [];
  const ts = titleSize(sl, o, blocks.length);
  const cap = f.height * SAFETY;
  const first = headerHeight(sl, ts, f) + 0.6;
  const cont = headerHeight({ title: sl.title, kicker: "", body: "" }, ts, f) + 0.6;
  const out: Block[][] = [[]];
  let used = first;
  const room = () => cap - used - (out[out.length - 1].length ? BLOCK_GAP : 0);
  const newPage = () => {
    out.push([]);
    used = cont;
  };
  const heights = blocks.map((b) => blockHeight(b, f.width, f));
  /** Height of the section a heading opens: the heading and blocks up to the next heading. */
  const sectionHeight = (i: number) => {
    let h = heights[i];
    for (let k = i + 1; k < blocks.length && blocks[k].type !== "heading"; k++) h += BLOCK_GAP + heights[k];
    return h;
  };
  blocks.forEach((b, i) => {
    const h = heights[i];
    // Start a section on a fresh page when it fits there but not in the rest of this one.
    if (b.type === "heading" && out[out.length - 1].length && used > cap * SECTION_FILL) {
      const sec = sectionHeight(i);
      if (sec > room() && sec <= cap - cont) newPage();
    }
    // Keep a heading with the block that follows it.
    const next = blocks[i + 1];
    if (b.type === "heading" && next && out[out.length - 1].length && h + BLOCK_GAP + Math.min(blockHeight(next, f.width, f), MIN_CHUNK_ROOM * 2) > room()) newPage();
    if (h <= room()) {
      used += h + (out[out.length - 1].length ? BLOCK_GAP : 0);
      out[out.length - 1].push(b);
      return;
    }
    if (out[out.length - 1].length && room() < MIN_CHUNK_ROOM) newPage();
    // Large row-based blocks flow into the remaining space; small ones move whole.
    const big = h > cap - cont || (h > cap * BIG_BLOCK && room() >= MIN_CHUNK_ROOM);
    const parts = big ? chunk(b, h, room(), cap - cont - BLOCK_GAP, f) : [b];
    parts.forEach((p, k) => {
      const ph = blockHeight(p, f.width, f);
      if (out[out.length - 1].length && (k > 0 || ph > room())) newPage();
      used += ph + (out[out.length - 1].length ? BLOCK_GAP : 0);
      out[out.length - 1].push(p);
    });
  });
  return out.filter((p, i) => p.length || i === 0);
}

/** Smallest height (cqw) an architecture diagram is squeezed into before it gets a slide of its own. */
const MIN_ARCH = 18;

/** Tell architecture diagrams how much room is left beside the title and the other blocks of their column. */
function giveRoom(sl: Slide, o: DeckOptions, f: Frame): Slide {
  if (!sl.groups.some((g) => g.some((b) => b.arch))) return sl;
  const columns = sl.groups.filter((g) => g.length).length;
  const blocks = sl.groups.flat().length;
  const free = f.height * SAFETY - headerHeight(sl, titleSize(sl, o, blocks), f) - 0.6;
  const groups = sl.groups.map((g) => {
    const mine = g.filter((b) => b.arch).length;
    if (!mine) return g;
    const others = g.reduce((h, b) => h + (b.arch ? 0 : blockHeight(b, f.width / columns, f)), BLOCK_GAP * (g.length - 1));
    const room = Math.max(MIN_ARCH, (free - others) / mine);
    return g.map((b) => (b.arch ? { ...b, room } : b));
  });
  return { ...sl, groups };
}

/** Where a page that starts with a part of a block begins, so that each page of a long table or code has its own line. */
const firstLine = (b: Block) => {
  const row = b.codeOffset ?? b.rowOffset ?? 0;
  if (!row || b.imported) return b.line;
  // Below the head and its rule, or the opening fence.
  return b.line + row + (b.type === "table" ? 2 : b.type === "code" ? 1 : 0);
};

export function paginate(deck: Deck, o: DeckOptions): Deck {
  const f = contentFrame(o);
  const total = deck.slides.length;
  const slides = deck.slides.flatMap((sl, i): Slide[] => {
    const base = { ...giveRoom(sl, o, f), sourceIndex: i, sourceTotal: total, part: 0, parts: 1 };
    if (!canSplitSlide(sl)) return [base];
    const ps = pages(base, o, f);
    if (ps.length < 2) return [base];
    return ps.map((blocks, k) => giveRoom({
      ...base,
      part: k,
      parts: ps.length,
      kicker: k ? "" : sl.kicker,
      body: k ? "" : sl.body,
      notes: k ? "" : sl.notes,
      groups: [blocks],
      anchorLine: k && blocks[0] ? firstLine(blocks[0]) : undefined,
    }, o, f));
  });
  return { ...deck, slides };
}

/** "01", "02" … in the order slides are shown. Continuation parts count too, as the audience sees them. */
export const slideNumber = (i: number) => String(i + 1).padStart(2, "0");

/** Number of authored slides (continuations excluded). */
export const sourceCount = (deck: Deck) => deck.slides[0]?.sourceTotal ?? deck.slides.length;
