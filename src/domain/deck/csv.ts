import type { Block, Deck } from "@/engine/types";
import { assetCandidates } from "./assets";
import { resolveRelative } from "./queries";

/** Tables and charts from CSV: written in the deck, or read from a file of its repository (`:::csv style=line file=../data/sales.csv`). */

/** How many rows are easy to read on a slide, and how many there are at most when more are asked for. */
const EASY = { table: 12, bar: 12, column: 24, line: 400 } as const;
const MOST = { table: 30, bar: 24, column: 24, line: 400 } as const;
const SERIES = 5;

export const isDataFile = (path: string) => /\.(csv|tsv)$/i.test(path);

/** What separates the cells: spreadsheets in many countries write semicolons. */
function delimiter(text: string): string {
  const head = text.slice(0, text.search(/\r?\n|$/)).replace(/"[^"]*"/g, "");
  const count = (d: string) => head.split(d).length;
  return [",", ";", "\t", "|"].reduce((a, b) => (count(b) > count(a) ? b : a));
}

/** Rows of a CSV text. Quoted cells may hold separators, quotes and line breaks. Empty rows are left out. */
export function parseCsv(src: string, separator?: string): string[][] {
  const text = src.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const d = separator ?? delimiter(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const end = () => {
    row.push(cell.replace(/\s+/g, " ").trim());
    cell = "";
  };
  for (let i = 0; i <= text.length; i++) {
    const c = text[i];
    if (quoted && c !== undefined) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') cell += text[++i];
      else quoted = false;
    } else if (c === '"' && !cell.trim()) quoted = true;
    else if (c === d) end();
    else if (c === "\n" || c === undefined) {
      end();
      if (row.some(Boolean)) rows.push(row);
      row = [];
    } else cell += c;
  }
  return rows;
}

export const csvLine = (cells: string[]) => cells.map((c) => (/[",\n]/.test(c) || c !== c.trim() ? `"${c.replaceAll('"', '""')}"` : c)).join(",");

/** A number as spreadsheets show it (`$1,200.50`, `1.200,50 €`, `12%`), or null. */
export function toNumber(cell: string): number | null {
  const t = cell.replace(/[\s'’]/g, "").replace(/^(-?)(?:[A-Z]{3}|[$€£¥₹])/, "$1").replace(/(?:[A-Z]{3}|[$€£¥₹%])$/, "");
  if (!/^-?\d[\d.,]*$/.test(t)) return null;
  const [dot, comma] = [t.lastIndexOf("."), t.lastIndexOf(",")];
  let plain = t;
  if (dot >= 0 && comma >= 0) plain = dot > comma ? t.replaceAll(",", "") : t.replaceAll(".", "").replace(",", ".");
  else if (comma >= 0) plain = /^-?\d{1,3}(,\d{2,3})*,\d{3}$/.test(t) ? t.replaceAll(",", "") : t.replace(",", ".");
  else if (/\..*\./.test(t)) plain = t.replaceAll(".", "");
  const n = Number(plain);
  return Number.isFinite(n) ? n : null;
}

/** The number a cell starts with, for the height of a bar: `12ms` is 12. */
export const valueOf = (cell: string | undefined) => toNumber(cell ?? "") ?? (parseFloat((cell ?? "").replace(/^[^\d.-]+/, "")) || 0);

const isYear = (c: string) => /^(19|20)\d\d$/.test(c);
const isTime = (c: string) => isYear(c) || /^(Q[1-4]|H[12])\b|^\d{1,4}[-/.]\d{1,2}([-/.]\d{1,4})?([T ].*)?$|^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i.test(c);

/** The kind of chart that suits what stands below it. */
export const chartStyle = (labels: string[]) => (labels.length > 3 && labels.every(isTime) ? "line" : labels.length > 8 || labels.some((l) => l.length > 14) ? "bar" : "column");

/** Columns that hold numbers, without the first, which names the rows. */
export const numberColumns = ([head = [], ...rows]: string[][]) => head.map((_, i) => i).filter((i) => i && rows.some((r) => r[i]) && rows.every((r) => !r[i] || toNumber(r[i]) !== null));

export interface DataView {
  style: string;
  /** Names of the columns to show; empty: those that suit the style. */
  columns: string[];
  first?: number;
  last?: number;
}

export const viewOf = (b: Pick<Block, "args" | "rows">): DataView => ({
  style: b.args?.style ?? "table",
  columns: parseCsv(b.rows?.[0] ?? "", ",")[0]?.filter(Boolean) ?? [],
  first: Math.max(0, parseInt(b.args?.first ?? "")) || undefined,
  last: Math.max(0, parseInt(b.args?.last ?? "")) || undefined,
});

export interface DataPick {
  /** What is shown, its head first. */
  rows: string[][];
  /** All columns of the file. */
  head: string[];
  /** Rows of the file, and how many were chosen before the slide's limit. */
  total: number;
  chosen: number;
  /** Chosen columns the file doesn't have. */
  unknown: string[];
}

/** The part of a file that a block shows. */
export function pickData(text: string, view: DataView): DataPick {
  const all = parseCsv(text);
  const [head = [], ...body] = all;
  const at = (name: string) => head.findIndex((h) => h.toLowerCase() === name.toLowerCase());
  const named = view.columns.map(at).filter((i) => i >= 0);
  const numbers = view.style === "table" ? [] : numberColumns(all).slice(0, SERIES);
  const cols = named.length ? named : numbers.length ? [0, ...numbers] : head.map((_, i) => i);
  const chosen = view.first ? body.slice(0, view.first) : view.last ? body.slice(-view.last) : body;
  const limits = view.first || view.last ? MOST : EASY;
  const most = limits[view.style as keyof typeof MOST] ?? limits.table;
  // Of a line the latest part says most.
  const shown = view.style === "line" && !view.first ? chosen.slice(-most) : chosen.slice(0, most);
  return { rows: [head, ...shown].map((r) => cols.map((i) => r[i] ?? "")), head, total: body.length, chosen: chosen.length, unknown: view.columns.filter((c) => at(c) < 0) };
}

/** The path a block's data is read from as written, or undefined. Spaces are written as %20. */
export const dataRef = (args: Record<string, string> | undefined) => args?.file?.replaceAll("%20", " ").replace(/^@\//, "/") || undefined;

/** Reads a file of the repository: its text, null when it isn't there, undefined while it loads. */
export type ReadData = (candidates: string[]) => string | null | undefined;

/** Put what the files hold into the blocks that show them. */
export function fillData(deck: Deck, deckPath: string, read: ReadData): Deck {
  if (!deck.slides.some((s) => s.groups.some((g) => g.some((b) => b.type === "csv" && b.args?.file)))) return deck;
  const problems = [...deck.problems];
  const fill = (b: Block, own: string): Block => {
    const ref = b.type === "csv" ? dataRef(b.args) : undefined;
    if (!ref) return b;
    const problem = (sev: "error" | "warn" | "info", msg: string) => void problems.push({ line: b.line, sev, msg });
    const text = isDataFile(ref) ? read(assetCandidates(own, ref)) : null;
    if (text == null) {
      if (text === null) problem("error", isDataFile(ref) ? `Can't find ${ref}` : `${ref} is not a .csv or .tsv file`);
      return { ...b, rows: [], data: { ref, state: text === null ? "missing" : "loading", head: [], columns: [], total: 0, chosen: 0 } };
    }
    const view = viewOf(b);
    const p = pickData(text, view);
    if (p.unknown.length) problem("warn", `${ref} has no column ${p.unknown.map((c) => `“${c}”`).join(", ")}. It has ${p.head.join(", ")}`);
    if (p.rows.length - 1 < p.chosen) problem("info", `Shows ${p.rows.length - 1} of ${p.chosen} rows. Add first=20 or last=20 to choose which`);
    return { ...b, rows: p.rows.map(csvLine), data: { ref, state: "ready", head: p.head, columns: p.rows[0], total: p.total, chosen: p.chosen } };
  };
  const slides = deck.slides.map((s) => {
    const own = s.imported ? resolveRelative(deckPath, s.imported) : deckPath;
    return { ...s, groups: s.groups.map((g) => g.map((b) => fill(b, own))) };
  });
  return { ...deck, slides, problems };
}

export interface DataUse {
  /** Where the file can be, the likeliest first. */
  candidates: string[];
  view: DataView;
}

/** Every file with data that a deck's Markdown uses. */
export function dataUses(md: string, deckPath: string): DataUse[] {
  const out: DataUse[] = [];
  const L = md.split("\n");
  L.forEach((l, i) => {
    const m = l.match(/^\s*:::csv\b(.*)$/);
    if (!m) return;
    const args = Object.fromEntries([...m[1].matchAll(/(\w+)=(\S+)/g)].map((a) => [a[1], a[2]]));
    const ref = dataRef(args);
    if (!ref || !isDataFile(ref)) return;
    const next = L.slice(i + 1).find((x) => x.trim()) ?? "";
    out.push({ candidates: assetCandidates(deckPath, ref), view: viewOf({ args, rows: /^\s*(:::|---\s*$)/.test(next) ? [] : [next] }) });
  });
  return out;
}

/** The data that goes along with a shared deck: only the columns and rows its slides show. */
export function collectData(md: string, deckPath: string, read: (path: string) => string | undefined): Record<string, string> {
  const uses = new Map<string, DataView[]>();
  for (const u of dataUses(md, deckPath)) {
    const path = u.candidates.find((p) => read(p) != null);
    if (path) uses.set(path, [...(uses.get(path) ?? []), u.view]);
  }
  const out: Record<string, string> = {};
  for (const [path, views] of uses) {
    const text = read(path)!;
    if (views.length === 1) {
      out[path] = pickData(text, views[0]).rows.map(csvLine).join("\n");
      continue;
    }
    // Shown in several ways: every row, but still no column that none of them shows.
    const shown = new Set(views.flatMap((v) => pickData(text, v).rows[0]));
    const [head = [], ...rows] = parseCsv(text);
    const cols = head.map((_, i) => i).filter((i) => shown.has(head[i]));
    out[path] = [head, ...rows].map((r) => csvLine(cols.map((i) => r[i] ?? ""))).join("\n");
  }
  return out;
}
