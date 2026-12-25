import type { Block, BlockType, Slide } from "@/engine/types";
import { splitOptions, withOptions } from "@/domain/deck/rows";
import { segmentKind, segmentSlide, slideLines } from "./outline";

/**
 * Where a text shown on a slide is written in the Markdown, so it can be edited on the slide itself.
 * Reads give the text as written (`**bold**`, `${name}`), writes leave everything around it alone.
 */
export interface Spot {
  part: "title" | "kicker" | "body" | "text" | "by" | "cell";
  /** The block's first line, the title's line, or for a kicker or body the slide's first line. */
  line: number;
  type?: BlockType;
  /** Row of the block, counted from 0. A table's head is -1. */
  row?: number;
  cell?: number;
  /** Half of a `Name, Role` cell. */
  piece?: 0 | 1;
}

export const spotKey = (s: Spot) => [s.part, s.line, s.row ?? "", s.cell ?? "", s.piece ?? ""].join(":");

interface Found {
  /** Lines the text takes up (inclusive); `to` before `from`: it is not there yet. */
  from: number;
  to: number;
  pre: string;
  text: string;
  post: string;
}

const joined = (L: string[], from: number, to: number, clean: (l: string) => string) => L.slice(from, to + 1).map((l) => clean(l).trim()).join(" ");

/** The lines of a block's rows, blank ones left out. A table's: its head first, without the rule. */
export function rowLines(L: string[], line: number, type: BlockType): number[] {
  const out: number[] = [];
  if (type === "table") {
    for (let i = line; i < L.length && L[i].trim().startsWith("|"); i++) if (!(i === line + 1 && isRule(L[i]))) out.push(i);
    return out;
  }
  if (!L[line]?.trim().startsWith(":::")) {
    const seg = segmentSlide(slideLines(L, line))[0];
    for (let i = line; seg && i <= line + seg.end; i++) if (segmentKind(L[i].trim()) === "list") out.push(i);
    return out;
  }
  for (let i = line + 1; i < L.length && !/^(:::|---)$/.test(L[i].trim()); i++) if (L[i].trim()) out.push(i);
  return out;
}

const isRule = (l: string) => /^[|:\-\s]+$/.test(l);

/** The line of row `row` of a block (-1: a table's head). */
export const rowLine = (L: string[], line: number, type: BlockType, row: number): number | undefined => rowLines(L, line, type)[type === "table" ? row + 1 : row];

/** The cells of a table row as written, spaces included. */
export function tableCells(l: string): { pre: string; cells: string[]; post: string } {
  const pre = l.match(/^\s*\|/)?.[0] ?? "";
  const post = l.slice(pre.length).match(/\|?\s*$/)?.[0] ?? "";
  return { pre, cells: l.slice(pre.length, l.length - post.length).split("|"), post };
}

const PIECE = /,\s+/;

/** `Name, Role` → its halves. */
export const pieces = (cell: string): [string, string] => {
  const m = cell.match(PIECE);
  return m ? [cell.slice(0, m.index), cell.slice(m.index! + m[0].length)] : [cell, ""];
};

function findCell(L: string[], s: Spot): Found | null {
  const type = s.type ?? "cards";
  const at = rowLine(L, s.line, type, s.row ?? 0);
  if (at === undefined) return null;
  const c = s.cell ?? 0;
  if (type === "table") {
    const { pre, cells, post } = tableCells(L[at]);
    while (cells.length <= c) cells.push(" ");
    const { text, options } = splitOptions(cells[c].trim());
    const kept = withOptions("", options);
    return { from: at, to: at, pre: `${pre}${cells.slice(0, c).map((x) => `${x}|`).join("")} `, text, post: `${kept && ` ${kept}`} ${cells.slice(c + 1).map((x) => `|${x}`).join("")}${post}` };
  }
  const { text: row, options } = splitOptions(L[at]);
  const end = withOptions("", options);
  const tail = end && ` ${end}`;
  if (type === "list") {
    const m = row.match(/^(\s*(?:[-*+]|\d+[.)])(?:\s+|$)(?:\[[ xX]\](?:\s+|$))?)(.*)$/);
    return m && { from: at, to: at, pre: m[1].replace(/\S$/, "$& "), text: m[2].trimEnd(), post: tail };
  }
  const m = row.match(/^(\s*(?:[-*]\s+)?)(.*)$/)!;
  const cells = m[2].split("|").map((x) => x.trim());
  while (cells.length <= c) cells.push("");
  const before = cells.slice(0, c).map((x) => `${x} | `).join("");
  const after = cells.slice(c + 1).map((x) => ` | ${x}`).join("");
  if (s.piece === undefined) return { from: at, to: at, pre: m[1] + before, text: cells[c], post: after + tail };
  const [name, role] = pieces(cells[c]);
  return s.piece ? { from: at, to: at, pre: `${m[1]}${before}${name}, `, text: role, post: after + tail } : { from: at, to: at, pre: m[1] + before, text: name, post: `${role && `, ${role}`}${after}${tail}` };
}

function find(L: string[], s: Spot): Found | null {
  if (s.part === "cell") return findCell(L, s);
  if (s.part === "title") {
    const m = L[s.line]?.match(/^(\s*#{1,6}\s+)(.*)$/);
    return m && { from: s.line, to: s.line, pre: m[1], text: m[2].trim(), post: "" };
  }
  if (s.part === "kicker") {
    const seg = segmentSlide(slideLines(L, s.line)).findLast((x) => x.kind === "kicker");
    if (!seg) return null;
    const m = L[s.line + seg.start].match(/^(\s*\^\s+)(.*)$/)!;
    return { from: s.line + seg.start, to: s.line + seg.start, pre: m[1], text: m[2].trim(), post: "" };
  }
  if (s.part === "body") {
    // The first text under the title, before any block.
    let titled = false;
    for (const x of segmentSlide(slideLines(L, s.line))) {
      if (x.kind === "para") return { from: s.line + x.start, to: s.line + x.end, pre: "", text: joined(L, s.line + x.start, s.line + x.end, (l) => l), post: "" };
      if (x.kind === "heading" && !titled && /^\s*#{1,2}\s/.test(x.lines[0])) titled = true;
      else if (!["kicker", "directive", "comment"].includes(x.kind)) return null;
    }
    return null;
  }
  const first = L[s.line];
  if (first === undefined) return null;
  const seg = segmentSlide(slideLines(L, s.line))[0];
  if (!seg) return null;
  const end = s.line + seg.end;
  if (s.part === "by") {
    const m = (L[end + 1] ?? "").match(/^(\s*[—–-]{1,2}\s+)(.*)$/);
    return { from: end + 1, to: m ? end + 1 : end, pre: m?.[1] ?? "— ", text: m?.[2].trim() ?? "", post: "" };
  }
  const m = first.match(/^(\s*(?:#{1,6}\s+|>\s*\[!\w+\]\s*|>\s?)?)(.*)$/)!;
  if (seg.kind === "callout" || seg.kind === "heading") return { from: s.line, to: s.line, pre: m[1].replace(/\S$/, "$& "), text: m[2].trim(), post: "" };
  if (seg.kind === "quote") return { from: s.line, to: end, pre: "> ", text: joined(L, s.line, end, (l) => l.trim().replace(/^>/, "")), post: "" };
  return seg.kind === "para" ? { from: s.line, to: end, pre: "", text: joined(L, s.line, end, (l) => l), post: "" } : null;
}

/** The text as written, or null when it can't be found (the deck changed under it). */
export const readSpot = (src: string, s: Spot): string | null => find(src.split("\n"), s)?.text ?? null;

/** One line, without the sign that separates cells. */
const clean = (s: Spot, value: string) => {
  const one = value.replace(/\s*\n\s*/g, " ").replace(/\u00a0/g, " ");
  return s.part === "cell" && s.type !== "list" ? one.replaceAll("|", "/") : one;
};

/**
 * Would `value` stay the text it is? While typing, an empty title or a paragraph starting with `- ` would
 * turn into something else and take the text away from under the caret, so it waits until typing is done.
 */
export function staysText(s: Spot, value: string): boolean {
  const v = value.trim();
  if (s.part === "cell") return s.type !== "list" || !!v;
  if (s.part === "by") return true;
  if (!v) return false;
  return s.part !== "text" && s.part !== "body" ? true : segmentKind(v) === null || s.type === "heading" || s.type === "quote" || s.type === "callout";
}

/** Write the text back. An emptied title, paragraph or list item is taken out. */
export function writeSpot(src: string, s: Spot, value: string, done = false): string {
  const L = src.split("\n");
  const f = find(L, s);
  if (!f) return src;
  const text = done ? clean(s, value).trim() : clean(s, value).trimStart();
  if (done && !text && !staysText(s, "")) {
    L.splice(f.from, f.to - f.from + 1);
    // Don't leave a wider gap than there was.
    if (!L[f.from]?.trim() && f.from > 0 && !L[f.from - 1]?.trim()) L.splice(f.from, 1);
    return L.join("\n");
  }
  if (s.part === "by" && !text) L.splice(f.from, f.to - f.from + 1);
  // Nothing before or after changed: keep the line exactly, also when it was written over several.
  else if (text !== f.text || f.to < f.from) L.splice(f.from, f.to - f.from + 1, (f.pre + text + f.post).trimEnd());
  return L.join("\n");
}

/** Spots of a slide's own texts. */
export const titleSpot = (sl: Slide): Spot => ({ part: "title", line: sl.titleLine });
export const headSpot = (sl: Slide, part: "kicker" | "body"): Spot => ({ part, line: sl.startLine });

/** Row `k` of a block as shown, counted in the whole block (long ones go on over several slides). */
export const rowIndex = (b: Block, k: number) => k + (b.rowOffset ?? 0);

export const cellSpot = (b: Block, k: number, cell = 0, piece?: 0 | 1): Spot => ({ part: "cell", line: (b.source ?? b).line, type: b.type, row: k < 0 ? k : rowIndex(b, k), cell, piece });
export const textSpot = (b: Block, part: "text" | "by" = "text"): Spot => ({ part, line: b.line, type: b.type });
