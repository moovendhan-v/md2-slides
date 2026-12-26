import type { Block, Slide } from "@/engine/types";
import { clicksEnabled } from "./queries";
import type { DeckOptions } from "./look";
import { isQuote, listText, quoteCells, rowCells, splitOptions } from "./rows";

/** Reading a deck aloud: what is said, about which part of the slide, and where it waits. */

export interface Line {
  /** Empty: there is nothing to say about it, so it is only shown for a moment. */
  text: string;
  /** What stands out meanwhile. Null: the whole slide. */
  at: { head: true } | { block: number; row?: number } | null;
  /** How many blocks have to be revealed for it. */
  clicks: number;
  /** Seconds to wait after it, where the notes say so. */
  pause?: number;
  /** It waits here until someone goes on. */
  stop?: boolean;
}

/** `@audio 2: …`, `@pause 2: 3`, `@stop 2` and `@skip 2` in the notes. Without a number they are about the title or, to wait, the end. */
const TAG = /^\s*@(audio|pause|stop|skip)\b[ \t]*(\d+)?[ \t]*[:)]?[ \t]*(.*)$/i;

/** The notes as people read them. */
export const notesText = (notes: string) =>
  notes
    .split("\n")
    .filter((l) => !TAG.test(l))
    .join("\n")
    .trim();

/** Markdown as someone would say it. */
export const spoken = (md: string) =>
  splitOptions(md)
    .text.replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/(\*\*|__|~~|`|==)/g, "")
    .replace(/(^|\s)[*_](\S[^*_]*)[*_](?=\W|$)/g, "$1$2")
    .replace(/\s*(?:→|->|=>)\s*/g, " to ")
    .replace(/\s+[·•|]\s+/g, ", ")
    .replace(/\p{Extended_Pictographic}\uFE0F?/gu, "")
    .replace(/\s+/g, " ")
    .trim();

const join = (cells: (string | undefined)[], by = ". ") =>
  cells
    .map((c) => spoken(c ?? "").replace(/[.:]$/, ""))
    .filter(Boolean)
    .join(by);

/** What is said about a block: one text for each row it shows, or one for the whole block. */
function said(b: Block): { rows: string[] } | { all: string } {
  const rows = b.rows ?? [];
  switch (b.type) {
    case "list":
      return { rows: rows.map((r) => spoken(listText(r))) };
    case "stats":
      return { rows: rows.map((r) => join(rowCells(r), ", ")) };
    case "timeline":
      return { rows: rows.map((r) => join([rowCells(r)[0], (rowCells(r)[1] ?? "").replace(/\?$/, "")])) };
    case "cards":
      if (isQuote(b)) return { rows: rows.map((r) => join([quoteCells(r).who, quoteCells(r).text], ": ")) };
      return { rows: rows.map((r) => join(rowCells(r).slice(1))) };
    case "flow":
      return { rows: rows.map((r) => join(rowCells(r).slice(1))) };
    case "table":
      return { rows: (b.tableRows ?? []).map((r) => join(r, ", ")) };
    case "gallery":
      return { all: "" };
    case "chart":
      return { all: join([b.args?._title ?? b.title, ...rows.map((r) => join(rowCells(r).slice(0, 2), ": "))], ", ") };
    case "quote":
      return { all: join([b.text, (b.by ?? "").replace(/^[—–-]+\s*/, "")]) };
    case "image":
      return { all: spoken(b.alt ?? "") };
    case "code":
      return { all: b.mermaid || b.arch ? "" : spoken(b.title ?? "") };
    case "heading":
    case "para":
    case "callout":
      return { all: spoken(b.text ?? "") };
    default:
      return { all: "" };
  }
}

/** The parts of one slide, as it is shown: what is above the blocks, then each point. */
function parts(sl: Slide, o: DeckOptions): Line[] {
  const reveals = clicksEnabled(sl, o);
  const points = sl.groups.flat().flatMap((b, block): Line[] => {
    const clicks = reveals ? block + 1 : 0;
    const s = said(b);
    return "all" in s ? [{ text: s.all, at: { block }, clicks }] : s.rows.map((text, k) => ({ text, at: { block, row: k + (b.rowOffset ?? 0) }, clicks }));
  });
  return [{ text: join([sl.title, sl.body]), at: { head: true }, clicks: 0 }, ...points];
}

const sentences = (text: string) => text.split(/(?<=[.!?])\s+/).filter(Boolean);

/** Long texts in pieces that a voice can make at once: between sentences or, failing that, between words. */
export function pieces(text: string, most = 280): string[] {
  const out: string[] = [];
  for (const s of sentences(text)) {
    for (const p of s.length > most ? (s.match(new RegExp(`\\S.{0,${most - 1}}(?=\\s|$)`, "g")) ?? [s]) : [s]) {
      const last = out.at(-1);
      if (last !== undefined && last.length + p.length < most) out[out.length - 1] = `${last} ${p}`;
      else out.push(p);
    }
  }
  return out;
}

const spread = (l: Line): Line[] => {
  const all = pieces(l.text);
  if (all.length < 2) return [l];
  // What comes after it comes after its last piece.
  return all.map((text, k) => (k === all.length - 1 ? { ...l, text } : { text, at: l.at, clicks: l.clicks }));
};

const words = (s: string) => new Set((s.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) ?? []).map((w) => w.slice(0, 6)));

/** The point a sentence of the notes is about: the one it shares most of its words with. */
function about(sentence: string, points: Line[]): Line | undefined {
  const own = words(sentence);
  let best: Line | undefined;
  let most = 0.3;
  for (const p of points) {
    const theirs = words(p.text);
    const share = theirs.size ? [...theirs].filter((w) => own.has(w)).length / theirs.size : 0;
    if (share > most) [best, most] = [p, share];
  }
  return best;
}

/**
 * What is said on slide `i`. Points are counted over all parts of a slide that was too long for one, so the numbers in
 * its notes stay right. With `notes`, the speaker notes are read where there are some, and show what they are about.
 */
export function speechOf(slides: Slide[], i: number, o: DeckOptions, notes = false): Line[] {
  const sl = slides[i];
  if (!sl) return [];
  let first = i;
  while (first > 0 && sl.sourceIndex !== undefined && slides[first - 1].sourceIndex === sl.sourceIndex) first--;
  const before = slides.slice(first, i).reduce((n, s) => n + parts(s, o).length - 1, 0);
  const isLast = slides[i + 1]?.sourceIndex === undefined || slides[i + 1].sourceIndex !== sl.sourceIndex;
  const written = slides[first].notes;

  const all = parts(sl, o);
  // The title is there again on every part, but said once.
  if (i > first) all[0] = { ...all[0], text: "" };
  const dropped = new Set<Line>(i > first || !all[0].text ? [all[0]] : []);
  const end: Partial<Line> = {};
  for (const l of written.split("\n")) {
    const [, tag, n, rest] = l.match(TAG) ?? [];
    if (!tag) continue;
    const name = tag.toLowerCase();
    if (n === undefined && (name === "pause" || name === "stop")) {
      if (isLast) Object.assign(end, name === "stop" ? { stop: true } : { pause: seconds(rest) });
      continue;
    }
    const at = Number(n ?? 0);
    const line = at === 0 ? (i === first ? all[0] : undefined) : at > before ? all[at - before] : undefined;
    if (!line) continue;
    if (name === "skip") dropped.add(line);
    else if (name === "stop") line.stop = true;
    else if (name === "pause") line.pause = seconds(rest);
    else {
      line.text = spoken(rest);
      dropped.delete(line);
    }
  }
  const script = notes && i === first ? sentences(spoken(notesText(written))) : [];
  const said = script.length ? fromNotes(script, all) : all.filter((l) => !dropped.has(l)).flatMap(spread);
  if (!said.length) said.push({ text: "", at: null, clicks: all.at(-1)!.clicks });
  Object.assign(said[said.length - 1], end);
  return said;
}

const seconds = (s: string) => {
  const n = parseFloat(s);
  return Number.isNaN(n) ? 2 : Math.min(60, Math.max(0, n));
};

function fromNotes(sentences: string[], all: Line[]): Line[] {
  const most = Math.max(...all.map((l) => l.clicks));
  const lines: Line[] = [];
  let clicks = 0;
  for (const text of sentences) {
    const p = about(text, all);
    clicks = Math.max(clicks, p?.clicks ?? 0);
    lines.push(...pieces(text).map((t) => ({ text: t, at: p?.at ?? null, clicks })));
    // What the notes do about a point also holds when they are read.
    const last = lines.at(-1);
    if (p && last) Object.assign(last, p.stop && { stop: true }, p.pause !== undefined && { pause: p.pause });
  }
  const last = lines.at(-1);
  if (last) last.clicks = most;
  return lines;
}

/** Only what a slide is about: its title and a point or two in whole sentences, said while all of it is there. */
export function shortOf(lines: Line[], enough = 70): Line[] {
  const said = lines.map((l) => l.text).filter(Boolean);
  if (!said.length) return lines.slice(0, 1);
  let text = said[0];
  const whole = said.slice(1).filter((t) => t.split(" ").length > 4);
  for (const next of whole.slice(0, 2)) if (text.length < enough) text += `${/[.!?:]$/.test(text) ? "" : "."} ${next}`;
  return [{ text, at: null, clicks: Math.max(...lines.map((l) => l.clicks)), pause: 1.4 }];
}

/** What is said on each slide. */
export const scriptOf = (slides: Slide[], o: DeckOptions, notes: boolean, brief: boolean): Line[][] =>
  slides.map((_, i) => speechOf(slides, i, o, notes)).map((l) => (brief ? shortOf(l) : l));
