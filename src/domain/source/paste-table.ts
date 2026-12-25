import { splitOptions, withOptions } from "@/domain/deck/rows";
import { parseOutline } from "./outline";
import { addColumn } from "./rows";
import { insertBlock } from "./slide-text";
import { rowLine, rowLines, tableCells } from "./spots";

/** Cells copied from Excel, Google Sheets or a web page, written as a table (or a chart) of the deck. */

export interface Grid {
  /** Every row has the same number of cells. */
  rows: string[][];
  /** Which cells are bold, where that is known. */
  bold?: boolean[][];
}

/** More than this can't be read on slides; what is left out is said. */
export const MOST = { rows: 100, columns: 12 };

const squash = (t: string) => t.replace(/\s+/g, " ").trim();

/** Make all rows as long as the longest. */
export function square(rows: string[][], bold?: boolean[][]): Grid {
  const n = Math.max(0, ...rows.map((r) => r.length));
  const fill = <T>(all: T[][], empty: T) => all.map((r) => Array.from({ length: n }, (_, i) => r[i] ?? empty));
  return { rows: fill(rows.map((r) => r.map(squash)), ""), bold: bold && fill(bold, false) };
}

/** Text of a spreadsheet: cells between tabs, those with line breaks in quotes. */
export function readTsv(text: string): string[][] {
  const src = text.replace(/\r\n?/g, "\n").replace(/\n$/, "");
  const rows: string[][] = [[]];
  for (let i = 0; i <= src.length; ) {
    // Only a quote that closes right before the next cell: `"New" offer` is just text.
    const quoted = src[i] === '"' ? src.slice(i).match(/^"((?:[^"]|"")*)"(?=\t|\n|$)/) : null;
    const [all] = quoted ?? src.slice(i).match(/^[^\t\n]*/)!;
    rows[rows.length - 1].push(quoted ? quoted[1].replaceAll('""', '"') : all);
    i += all.length;
    if (src[i] === "\n") rows.push([]);
    i++;
  }
  return rows;
}

/** Whether text without any formatting was cells, not just a text with a tab in it. */
export function tsvGrid(text: string): Grid | null {
  if (!text.includes("\t")) return null;
  const rows = readTsv(text);
  return rows.length > 1 && rows.every((r) => r.length === rows[0].length) && rows[0].some((c) => c.trim()) ? square(rows) : null;
}

/** Without the rows and columns that hold nothing. */
export function tidy({ rows, bold }: Grid): Grid {
  const cols = (rows[0] ?? []).map((_, i) => i).filter((i) => rows.some((r) => r[i]));
  const kept = rows.map((_, i) => i).filter((i) => rows[i].some(Boolean));
  const pick = <T>(all: T[][]) => kept.map((i) => cols.map((c) => all[i][c]));
  return { rows: pick(rows), bold: bold && pick(bold) };
}

/** The part that fits, and what was left out. */
export function limit({ rows, bold }: Grid): { grid: Grid; left: string } {
  const over = [
    [rows.length - MOST.rows, "row"],
    [(rows[0]?.length ?? 0) - MOST.columns, "column"],
  ] as const;
  const cut = <T>(all: T[][]) => all.slice(0, MOST.rows).map((r) => r.slice(0, MOST.columns));
  return { grid: { rows: cut(rows), bold: bold && cut(bold) }, left: over.filter(([n]) => n > 0).map(([n, what]) => `${n} ${what}${n > 1 ? "s" : ""}`).join(" and ") };
}

/** A cell that reads as it did in the spreadsheet: no sign that would end it or mean something else here. */
function cellText(t: string): string {
  let s = squash(t).replaceAll("|", "/").replaceAll("${", "$ {").replaceAll("**", "* *");
  if (Object.keys(splitOptions(s).options).length) s = s.replace(/\{([^{}]*)\}$/, "($1)");
  return /^[-:]+$/.test(s) ? s.replace(/-+/g, "–") : s;
}

const line = (cells: string[]) => `| ${cells.map((c) => c || " ").join(" | ")} |`;

/** A number as spreadsheets show it (`$1,200.50`, `1.200,50 €`, `12%`), or null. */
export function toNumber(cell: string): number | null {
  const t = cell.replace(/[\s'’]/g, "").replace(/^(?:[A-Z]{3}|[$€£¥₹])/, "").replace(/(?:[A-Z]{3}|[$€£¥₹%])$/, "");
  if (!/^-?\d[\d.,]*$/.test(t)) return null;
  const [dot, comma] = [t.lastIndexOf("."), t.lastIndexOf(",")];
  let plain = t;
  if (dot >= 0 && comma >= 0) plain = dot > comma ? t.replaceAll(",", "") : t.replaceAll(".", "").replace(",", ".");
  else if (comma >= 0) plain = /^-?\d{1,3}(,\d{2,3})*,\d{3}$/.test(t) ? t.replaceAll(",", "") : t.replace(",", ".");
  else if (/\..*\./.test(t)) plain = t.replaceAll(".", "");
  const n = Number(plain);
  return Number.isFinite(n) ? n : null;
}

const isYear = (c: string) => /^(19|20)\d\d$/.test(c);
const isTime = (c: string) => isYear(c) || /^(Q[1-4]|H[12])\b|^\d{1,4}[-/.]\d{1,2}([-/.]\d{1,4})?$|^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i.test(c);

/** Only numbers were copied, without the names above them. */
const hasNoHead = ({ rows }: Grid) =>
  rows.length > 1 && rows[0].some((c, i) => toNumber(c) !== null && !isYear(c) && rows.every((r) => !r[i] || toNumber(r[i]) !== null));

/** Relative widths, so that a column with texts gets more room than one with numbers. */
function widths(rows: string[][]): number[] {
  const longest = rows[0].map((_, i) => Math.min(48, Math.max(...rows.map((r) => r[i].length))));
  const base = Math.max(10, Math.min(...longest));
  return longest.map((l) => (l > 18 ? Math.min(3, Math.round(l / base)) : 1)).map((w, _, all) => (all.every((x) => x === w) ? 1 : w));
}

/** The table in Markdown; a single column becomes a list and a single cell a text. */
export function gridMarkdown(grid: Grid): { md: string; what: "table" | "list" | "text" } {
  const rows = grid.rows.map((r) => r.map(cellText));
  if (rows[0].length === 1) return rows.length === 1 ? { md: rows[0][0].replace(/^(#{1,6}\s|[>^]|[-*+]\s|:::|```|<<<|!\[|note:)/i, "– $1"), what: "text" } : { md: rows.map((r) => `- ${r[0]}`).join("\n"), what: "list" };
  const body = rows.map((_, i) => i).slice(1);
  // All of it bold says nothing about a part of it. The first column is bold anyway.
  const some = grid.bold && body.some((i) => rows[i].some((c, j) => c && !grid.bold![i][j]));
  const text = rows.map((r, i) => (i && some ? r.map((c, j) => (c && j && grid.bold![i][j] ? `**${c}**` : c)) : r));
  const all = hasNoHead(grid) ? [rows[0].map(() => ""), ...text] : text;
  const w = widths(rows);
  return { md: [line(all[0].map((c, i) => withOptions(c, { w: w[i] > 1 ? String(w[i]) : undefined }))), `|${"---|".repeat(w.length)}`, ...all.slice(1).map(line)].join("\n"), what: "table" };
}

/** The same as a chart: names in the first column, numbers beside them. Null when that would show nothing sensible. */
export function gridChart(grid: Grid): string | null {
  const noHead = hasNoHead(grid);
  const head = noHead ? grid.rows[0].map(() => "") : grid.rows[0];
  // A total among its parts would dwarf them.
  const rows = (noHead ? grid.rows : grid.rows.slice(1)).filter((r) => !/^(grand |sub)?total\b|^sum$/i.test(r[0]));
  if (rows.length < 2 || rows.length > 24 || rows.some((r) => !r[0]) || rows.every((r) => toNumber(r[0]) !== null && !isYear(r[0]))) return null;
  const series = head.map((_, i) => i).filter((i) => i && rows.every((r) => (toNumber(r[i]) ?? -1) >= 0));
  if (!series.length || series.length > 5) return null;
  const labels = rows.map((r) => cellText(r[0]));
  const style = rows.length > 3 && rows.every((r) => isTime(r[0])) ? "line" : rows.length > 8 || labels.some((l) => l.length > 14) ? "bar" : "column";
  const value = (c: string) => `${toNumber(c)}${c.trim().endsWith("%") ? "%" : ""}`;
  if (series.length === 1) {
    const [i] = series;
    return [...(head[i] ? [`### ${cellText(head[i])}`, ""] : []), `:::chart style=${style}`, ...rows.map((r, k) => `- ${labels[k]} | ${value(r[i])}`), ":::"].join("\n");
  }
  const names = [cellText(head[0]) || "Name", ...series.map((i, k) => cellText(head[i]) || `Series ${k + 1}`)];
  return [":::csv style=" + style, csvLine(names), ...rows.map((r, k) => csvLine([labels[k], ...series.map((i) => value(r[i]))])), ":::"].join("\n");
}

const csvLine = (cells: string[]) => cells.map((c) => squash(c).replaceAll('"', "'")).map((c) => (c.includes(",") ? `"${c}"` : c)).join(",");

/** Write cells over those of the table at `at`, from one cell on, as in a spreadsheet. It grows where they need more room. */
export function fillTable(src: string, at: number, row: number, cell: number, rows: string[][]): string {
  let next = src;
  const table = { type: "table" as const, line: at, args: {} };
  const width = () => tableCells(next.split("\n")[at]).cells.length;
  while (width() < cell + rows[0].length) next = addColumn(next, table, width() - 1);
  const L = next.split("\n");
  const columns = width();
  rows.forEach((cells, i) => {
    let n = rowLine(L, at, "table", row + i);
    if (n === undefined) {
      const lines = rowLines(L, at, "table");
      // The rule under the head is no row.
      n = Math.max(lines[lines.length - 1], /^[|:\-\s]+$/.test(L[at + 1] ?? "") && L[at + 1].trim() ? at + 1 : at) + 1;
      L.splice(n, 0, line(Array(columns).fill("")));
    }
    const is = tableCells(L[n]);
    while (is.cells.length < columns) is.cells.push(" ");
    cells.forEach((c, j) => (is.cells[cell + j] = ` ${withOptions(cellText(c), splitOptions(is.cells[cell + j].trim()).options)} `));
    L[n] = (is.pre || "| ") + is.cells.join("|") + (is.post.includes("|") ? is.post : "|");
  });
  return L.join("\n");
}

/** Add rows to the table at `at`, below its row `after`. */
function addRows(src: string, at: number, after: number, rows: string[][]): string {
  const L = src.split("\n");
  const head = tableCells(L[at]).cells;
  const same = rows.length > 1 && rows[0].every((c, i) => cellText(c).toLowerCase() === splitOptions((head[i] ?? "").trim()).text.toLowerCase());
  const add = same ? rows.slice(1) : rows;
  const first = rowLines(L, at, "table")[0];
  const from = after < 0 ? first + (/^[|:\-\s]+$/.test(L[first + 1] ?? "") ? 2 : 1) : rowLine(L, at, "table", after)! + 1;
  L.splice(from, 0, ...add.map(() => line(head.map(() => ""))));
  return fillTable(L.join("\n"), at, after + 1, 0, add);
}

/** Whether a title is selected: going to a slide does that. It is a place then, not something to paste over. */
export const isPlace = (src: string, from: number, to: number) => from < to && (!from || src[from - 1] === "\n") && /^#{1,6}\s.*$/.test(src.slice(from, to));

/**
 * The Markdown after cells were pasted over `from`–`to`: a table on lines of its own, more rows inside a table or a
 * `:::csv` block. Null where a table means nothing (code, notes, comments) and the text should go in as it is.
 */
export function pasteGrid(src: string, from: number, to: number, grid: Grid): string | null {
  const n = src.slice(0, from).split("\n").length - 1;
  const start = src.lastIndexOf("\n", from - 1) + 1;
  const { md } = gridMarkdown(grid);
  const { head, slides } = parseOutline(src);
  if (isPlace(src, from, to)) return insertBlock(src, n, md).src;
  if (n < head.length) return insertBlock(src, slides[0].line, md).src;
  const slide = slides.findLast((s) => s.line <= n) ?? slides[0];
  const seg = slide.segments.find((s) => slide.line + s.start <= n && n <= slide.line + s.end);
  const lineEnd = (src + "\n").indexOf("\n", from);
  // Right before a block, or right behind it, is not in it. Notes go on to the end of the slide.
  const outside = seg && ((n === slide.line + seg.start && from === start) || (n === slide.line + seg.end && seg.end > seg.start && from === lineEnd && /^(`{3,}|:::|.*-->)$/.test(src.slice(start, lineEnd).trim())));
  if (seg && !outside) {
    if (["code", "notes", "comment", "directive"].includes(seg.kind)) return null;
    if (seg.kind === "fence") {
      if (seg.label !== ":::csv" || from !== to) return null;
      const rows = grid.rows.map(csvLine).join("\n");
      return src.slice(0, lineEnd) + (src.slice(start, lineEnd).trim() ? "\n" : "") + rows + src.slice(lineEnd);
    }
    if (seg.kind === "table") return from === to ? addRows(src, slide.line + seg.start, Math.max(0, rowLines(src.split("\n"), slide.line + seg.start, "table").findLastIndex((l) => l <= n)) - 1, grid.rows) : null;
  }
  const before = src.slice(0, from).replace(/[ \t]+$/, "");
  const after = src.slice(to).replace(/^[ \t]+(?=\n|$)/, "");
  const above = !before || before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
  const below = !after || after.startsWith("\n\n") || after === "\n" ? "" : after.startsWith("\n") ? "\n" : "\n\n";
  return before + above + md + below + after;
}
