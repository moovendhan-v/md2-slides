import type { Block, Slide } from "@/engine/types";
import { blockRange } from "./blocks";
import { commentsAbove, isCommentSegment } from "./comments";
import { parseOutline, type OutlineSlide, type Segment } from "./outline";
import { insertBlock, slideIndexAt } from "./slide-text";

/** Moving blocks around on the slides, and putting new ones between them: only whole lines of the Markdown change place. */

/** Next to the block on `line`: above or below it, or in a new column beside its own. */
export interface Beside {
  line: number;
  side: "before" | "after" | "left" | "right";
}
/** At the end of the slide written at `slide`. */
export interface AtEnd {
  slide: number;
}
export type Place = Beside | AtEnd;

/** More columns than this don't fit next to each other. */
export const MAX_COLUMNS = 3;

/** A line that can be found again wherever it goes. */
interface Row {
  text: string;
}

const HEAD = new Set(["kicker", "directive"]);
const isTitle = (s: Segment) => s.kind === "heading" && /^\s*#{1,2}\s/.test(s.lines[0]);

/** The blocks of a slide by column. What belongs to the slide itself (title, kicker, text, notes) is left out. */
function columnsOf(slide: OutlineSlide): Segment[][] {
  const out: Segment[][] = [[]];
  let title = false;
  let body = false;
  for (const s of slide.segments) {
    if (s.kind === "notes") break;
    if (s.kind === "columns") out.push([]);
    else if (HEAD.has(s.kind) || s.kind === "comment") continue;
    else if (isTitle(s) && !title) title = true;
    // The first text, with no block above it, is the text of the slide.
    else if (s.kind === "para" && !body && out.length === 1 && !out[0].length) body = true;
    else out[out.length - 1].push(s);
  }
  return out;
}

/** Take out the empty lines and `|||` that a block leaves behind, and `cols` when it no longer fits. */
function tidy(src: string, line: number, keep: number[]): { src: string; lines: number[] } {
  const slide = parseOutline(src).slides[slideIndexAt(src, line)];
  const rows: (Row | null)[] = src.split("\n").map((text) => ({ text }));
  const kept = keep.map((k) => rows[k]);
  const columns = columnsOf(slide);
  const breaks = slide.segments.filter((s) => s.kind === "columns").map((s) => slide.line + s.start);
  const empty = columns.flatMap((c, i) => (c.length ? [] : [i]));
  // The break after an empty column goes; for the last column the one before it.
  let last = columns.length - 1;
  for (const i of [...empty].reverse()) {
    if (!breaks.length) break;
    rows[breaks[i < last ? i : i - 1]] = null;
    breaks.splice(i < last ? i : i - 1, 1);
    last--;
  }
  const left = rows.slice(slide.line, slide.line + slide.lines.length).filter((r) => r !== null);
  // One empty line is enough, outside of code and fences.
  const inside = new Set(slide.segments.flatMap((s) => (["code", "fence", "notes"].includes(s.kind) ? s.lines.map((_, k) => rows[slide.line + s.start + k]) : [])));
  const clean = left.filter((r, i) => inside.has(r) || r.text.trim() || i === 0 || left[i - 1].text.trim());
  const all = [...rows.slice(0, slide.line), ...clean, ...rows.slice(slide.line + slide.lines.length)].filter((r) => r !== null);
  return { src: all.map((r) => r.text).join("\n"), lines: kept.map((r) => (r ? all.indexOf(r) : -1)) };
}

/** Where lines go for `place`, and what separates them from what is there. */
function gapFor(src: string, place: Beside, target: Block): { at: number; before: string[]; after: string[] } | null {
  const L = src.split("\n");
  const range = blockRange(src, target);
  if (place.side === "before") return { at: commentsAbove(L, range.start), before: [], after: [""] };
  if (place.side === "after") return { at: range.end + 1, before: [""], after: [""] };
  const slide = parseOutline(src).slides[slideIndexAt(src, place.line)];
  const columns = columnsOf(slide);
  const column = columns.find((c) => c.some((s) => slide.line + s.start === place.line));
  if (!column) return null;
  if (place.side === "left") return { at: commentsAbove(L, slide.line + column[0].start), before: [], after: ["", "|||", ""] };
  let end = slide.line + column[column.length - 1].end;
  // Who said a quote stands on a line of its own.
  if (column.length && end < range.end) end = range.end;
  return { at: end + 1, before: ["", "|||", ""], after: [""] };
}

/** Column widths are for the columns there were. `cut`: the line that is gone, if any. */
function dropWidths(src: string, slideLine: number, was: number): { src: string; cut?: number } {
  const slide = parseOutline(src).slides[slideIndexAt(src, slideLine)];
  if (columnsOf(slide).filter((c) => c.length).length === was) return { src };
  const L = src.split("\n");
  for (const s of slide.segments) {
    if (s.kind !== "directive" || !/[-;\s]cols\s*:/.test(s.lines[0])) continue;
    const at = slide.line + s.start;
    const next = L[at].replace(/\s*\bcols\s*:[^;]*?(;|(?=\s*-->))/, "");
    if (/^\s*<!--\s*-->\s*$/.test(next)) {
      L.splice(at, 1);
      return { src: L.join("\n"), cut: at };
    }
    L[at] = next.replace(/;\s*-->/, " -->").replace(/<!--(?=\S)/, "<!-- ");
    break;
  }
  return { src: L.join("\n") };
}

const columnCount = (src: string, line: number) => {
  const { slides } = parseOutline(src);
  return columnsOf(slides[slideIndexAt(src, line)]).filter((c) => c.length).length;
};

/** Finish an edit that put a block at `line`: clean up its slide, and the one it came from. */
function finish(src: string, line: number, from: { slide: number; columns: number } | null, into: number): { src: string; line: number } {
  let r = { src, line };
  const clean = (at: number, columns: number) => {
    const t = tidy(r.src, at, [r.line]);
    const next = dropWidths(t.src, Math.min(at, t.src.split("\n").length - 1), columns);
    r = { src: next.src, line: t.lines[0] - (next.cut !== undefined && next.cut < t.lines[0] ? 1 : 0) };
  };
  const later = from && slideIndexAt(src, from.slide) > slideIndexAt(src, line);
  // The later slide first, so that the lines of the other stay where they are.
  if (from && later) clean(from.slide, from.columns);
  clean(r.line, into);
  if (from && !later && slideIndexAt(r.src, from.slide) !== slideIndexAt(r.src, r.line)) clean(from.slide, from.columns);
  return r;
}

/** Move block `b` to `place`. `target`: the block that `place` is next to. Says where it stands now. */
export function moveBlock(src: string, b: Block, place: Place, target?: Block): { src: string; line: number } {
  const same = { src, line: b.line };
  const own = blockRange(src, b);
  const L = src.split("\n");
  const first = commentsAbove(L, own.start);
  const home = parseOutline(src).slides[slideIndexAt(src, b.line)];
  const was = columnCount(src, b.line);
  let gap: { at: number; before: string[]; after: string[] } | null;
  if ("slide" in place) {
    const { slides } = parseOutline(src);
    const end = columnsOf(slides[slideIndexAt(src, place.slide)]).flat().at(-1);
    if (slides[slideIndexAt(src, place.slide)] === undefined || (end && slides[slideIndexAt(src, place.slide)].line + end.start === b.line)) return same;
    const added = insertBlock(src, place.slide, "\u0000");
    const at = added.line;
    gap = { at: added.src.split("\n")[at - 1]?.trim() === "" && L[at - 1]?.trim() !== "" ? at - 1 : at, before: [""], after: [""] };
  } else {
    if (!target || place.line === b.line) return same;
    gap = gapFor(src, place, target);
  }
  // Into its own lines: it stays where it is.
  if (!gap || (gap.at > first && gap.at <= own.end)) return same;
  const into = "slide" in place ? columnCount(src, place.slide) : columnCount(src, place.line);
  const rows: Row[] = L.map((text) => ({ text }));
  const moving = rows.slice(first, own.end + 1);
  const wrap = (x: string[]) => x.map((text) => ({ text }));
  const gone = new Set(moving);
  const next = [...rows.slice(0, gap.at), ...wrap(gap.before), ...moving.map((r) => ({ ...r })), ...wrap(gap.after), ...rows.slice(gap.at)].filter((r) => !gone.has(r));
  const removedAbove = gap.at > own.end ? moving.length : 0;
  const line = gap.at + gap.before.length + (own.start - first) - removedAbove;
  // The slide it came from starts further down when the block went into an earlier one.
  const added = gap.at <= home.line ? moving.length + gap.before.length + gap.after.length : 0;
  const r = finish(next.map((x) => x.text).join("\n"), line, { slide: home.line + added, columns: was }, into);
  // Back where it was, with other empty lines: nothing has changed.
  return r.src.replace(/\n\s*\n/g, "\n") === src.replace(/\n\s*\n/g, "\n") ? same : r;
}

/** Put new Markdown at `place`. */
export function placeBlock(src: string, md: string, place: Place, target?: Block): { src: string; line: number } {
  if ("slide" in place || !target) return insertBlock(src, "slide" in place ? place.slide : place.line, md);
  const gap = gapFor(src, place, target);
  if (!gap) return insertBlock(src, place.line, md, place.line);
  const columns = columnCount(src, place.line);
  const L = src.split("\n");
  L.splice(gap.at, 0, ...gap.before, ...md.trim().split("\n"), ...gap.after);
  return finish(L.join("\n"), gap.at + gap.before.length, null, columns);
}

const whole = (b: Block) => b.source ?? b;

/** Where `b` goes with one step in a direction; null when there is nowhere to go. */
export function stepPlace(slide: Slide, b: Block, dir: "up" | "down" | "left" | "right"): { place: Beside; target: Block } | null {
  const line = whole(b).line;
  const columns = slide.groups.filter((g) => g.length);
  const c = columns.findIndex((g) => g.some((x) => whole(x).line === line));
  if (c < 0) return null;
  const i = columns[c].findIndex((x) => whole(x).line === line);
  const to = (t: Block | undefined, side: Beside["side"]) => (t ? { place: { line: whole(t).line, side }, target: whole(t) } : null);
  if (dir === "up") return to(columns[c][i - 1], "before");
  if (dir === "down") return to(columns[c][i + 1], "after");
  const next = columns[c + (dir === "left" ? -1 : 1)];
  if (next) return next[i] ? to(next[i], "before") : to(next[next.length - 1], "after");
  // At the edge: a column of its own, unless it has one.
  return columns[c].length > 1 && columns.length < MAX_COLUMNS ? to(columns[c].find((x) => whole(x).line !== line), dir) : null;
}
