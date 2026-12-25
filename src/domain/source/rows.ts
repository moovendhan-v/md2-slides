import type { Block, BlockType } from "@/engine/types";
import { isQuote, rowCells, splitOptions, withOptions, type RowOptions } from "@/domain/deck/rows";
import { removeBlock } from "./blocks";
import { rowLine, rowLines, tableCells } from "./spots";

/** Edits of single rows (cards, items, table rows) and of a table's columns. Pure: (src, …) → new src. */

const HAS_ROWS: BlockType[] = ["cards", "stats", "flow", "timeline", "list", "table", "chart", "gallery"];
export const hasRows = (b: Block) => HAS_ROWS.includes(b.type);

/** What a new row says until something else is typed. */
function blank(b: Block, like: string): string {
  const mark = like.match(/^\s*(?:[-*+]|\d+[.)])\s+/)?.[0] ?? "- ";
  switch (b.type) {
    case "cards": {
      const plain = rowCells(like).length < 3;
      return isQuote(b) ? `- ${plain ? "" : "user | "}Name, Role | What they said` : "- sparkle | New card | What it says";
    }
    case "flow":
      return "- circle | New step | detail";
    case "stats":
      return "- 10 | Label";
    case "timeline":
      return "- Next | What happens";
    case "chart":
      return "- Label | 10";
    case "gallery":
      return "- | Caption";
    case "list": {
      const n = mark.match(/^(\s*)(\d+)([.)]\s+)$/);
      return `${n ? `${n[1]}${+n[2] + 1}${n[3]}` : mark}${/^\s*[-*+]\s+\[[ xX]\]/.test(like) ? "[ ] " : ""}New point`;
    }
    default:
      return mark;
  }
}

const whole = (b: Block) => b.source ?? b;

/** Add a row after row `after` (-1: as the first). Table rows start empty. */
export function addRow(src: string, shown: Block, after: number): string {
  const b = whole(shown);
  const L = src.split("\n");
  if (b.type === "table") {
    const at = after < 0 ? (rowLines(L, b.line, "table")[1] ?? endOfHead(L, b.line)) : (rowLine(L, b.line, "table", after) ?? L.length - 1) + 1;
    L.splice(at, 0, `|${"  |".repeat(tableCells(L[b.line]).cells.length)}`);
    return L.join("\n");
  }
  const all = rowLines(L, b.line, b.type);
  const like = all[Math.max(0, after)];
  L.splice(after < 0 ? (all[0] ?? b.line + 1) : (like ?? b.line) + 1, 0, blank(b, like === undefined ? "" : L[like]));
  return L.join("\n");
}

const endOfHead = (L: string[], line: number) => line + (/^[|:\-\s]+$/.test(L[line + 1] ?? "") && L[line + 1]?.trim() ? 2 : 1);

/** Take a row out. The last one takes the whole block with it. */
export function removeRow(src: string, shown: Block, row: number): string {
  const b = whole(shown);
  const L = src.split("\n");
  if (rowLines(L, b.line, b.type).length <= 1) return removeBlock(src, b);
  const at = rowLine(L, b.line, b.type, row);
  // A table without its head would not be one.
  if (at === undefined || (b.type === "table" && row < 0)) return src;
  L.splice(at, 1);
  return L.join("\n");
}

export function duplicateRow(src: string, shown: Block, row: number): string {
  const b = whole(shown);
  const L = src.split("\n");
  const at = rowLine(L, b.line, b.type, row);
  if (at === undefined || row < 0) return src;
  L.splice(at + 1, 0, L[at]);
  return L.join("\n");
}

export function moveRow(src: string, shown: Block, from: number, to: number): string {
  const b = whole(shown);
  const L = src.split("\n");
  const [a, z] = [rowLine(L, b.line, b.type, from), rowLine(L, b.line, b.type, to)];
  if (from < 0 || to < 0 || a === undefined || z === undefined || a === z) return src;
  const [line] = L.splice(a, 1);
  L.splice(z, 0, line);
  return L.join("\n");
}

/** Change the icon or picture a row starts with. Quote cards written without one get it. */
export function setRowFace(src: string, shown: Block, row: number, icon: string): string {
  const b = whole(shown);
  const L = src.split("\n");
  const at = rowLine(L, b.line, b.type, row);
  if (at === undefined) return src;
  const [, mark, rest] = L[at].match(/^(\s*(?:[-*]\s+)?)(.*)$/)!;
  L[at] = mark + (rowCells(L[at]).length < (isQuote(b) ? 3 : 2) ? `${icon} | ${rest}` : rest.replace(/^[^|]*/, `${icon} `));
  return L.join("\n");
}

/** Set or, with null, clear options at the end of a row. In a table they stand in its last cell. */
export function setRowOptions(src: string, shown: Block, row: number, patch: { [K in keyof RowOptions]?: string | null }): string {
  const b = whole(shown);
  const L = src.split("\n");
  const at = rowLine(L, b.line, b.type, row);
  if (at === undefined) return src;
  if (b.type === "table") return setCellOptions(L, at, tableCells(L[at]).cells.length - 1, patch);
  L[at] = patched(L[at], patch);
  return L.join("\n");
}

function patched(text: string, patch: { [K in keyof RowOptions]?: string | null }) {
  const now = splitOptions(text);
  const next: Record<string, string | null | undefined> = { ...now.options, ...patch };
  return withOptions(now.text.trimEnd(), Object.fromEntries(Object.entries(next).filter(([, v]) => v)) as RowOptions);
}

function setCellOptions(L: string[], at: number, cell: number, patch: { [K in keyof RowOptions]?: string | null }) {
  const { pre, cells, post } = tableCells(L[at]);
  cells[cell] = ` ${patched((cells[cell] ?? "").trim(), patch)} `;
  L[at] = pre + cells.join("|") + post;
  return L.join("\n");
}

/** Change every line of a table, its rule included. */
function eachTableLine(src: string, line: number, fn: (cells: string[], rule: boolean, row: number) => string[]): string {
  const L = src.split("\n");
  for (let i = line; i < L.length && L[i].trim().startsWith("|"); i++) {
    const { pre, cells, post } = tableCells(L[i]);
    L[i] = pre + fn(cells, i === line + 1 && /^[|:\-\s]+$/.test(L[i]), i - line).join("|") + (post.includes("|") ? post : `|${post}`);
  }
  return L.join("\n");
}

/** Row colours stand in the last cell; keep them there when columns change. */
const keepOptions = (cells: string[], next: string[]) => {
  const { options } = splitOptions(cells[cells.length - 1].trim());
  if (!options.color) return next;
  const bare = next.map((c) => {
    const s = splitOptions(c.trim());
    return s.options.color ? ` ${withOptions(s.text, { ...s.options, color: undefined })} ` : c;
  });
  const last = splitOptions(bare[bare.length - 1].trim());
  bare[bare.length - 1] = ` ${withOptions(last.text, { ...last.options, color: options.color })} `;
  return bare;
};

export const addColumn = (src: string, shown: Block, after: number) =>
  eachTableLine(src, whole(shown).line, (cells, rule, row) => keepOptions(cells, [...cells.slice(0, after + 1), rule ? "---" : row ? "  " : " New ", ...cells.slice(after + 1)]));

export const removeColumn = (src: string, shown: Block, at: number) =>
  tableCells(src.split("\n")[whole(shown).line] ?? "").cells.length < 2 ? removeBlock(src, whole(shown)) : eachTableLine(src, whole(shown).line, (cells) => keepOptions(cells, cells.filter((_, i) => i !== at)));

export const moveColumn = (src: string, shown: Block, from: number, to: number) =>
  eachTableLine(src, whole(shown).line, (cells) => {
    if (!cells[from] || to < 0 || to >= cells.length) return cells;
    const next = [...cells];
    next.splice(to, 0, ...next.splice(from, 1));
    return keepOptions(cells, next);
  });

/** Width of a table's columns, relative to each other. */
export function setColumnWidths(src: string, shown: Block, widths: Record<number, number | null>): string {
  let next = src;
  for (const [cell, w] of Object.entries(widths)) next = setCellOptions(next.split("\n"), whole(shown).line, +cell, { w: w === null || w === 1 ? null : String(w) });
  return next;
}
