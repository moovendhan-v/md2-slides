import type { Block } from "@/engine/types";

/**
 * What one row can say about itself, at its end: `- rocket | Title | Text {w=2 color=accent}`.
 * `w` and `h`: how many places of the grid it takes (or, in a table's head, how wide the column is).
 */
export interface RowOptions {
  w?: string;
  h?: string;
  color?: string;
}

const OPTIONS = /\s*\{((?:\s*(?:w|h|color)=[^\s{}|]+)+)\s*\}\s*$/;

/** The text without its options, and the options. */
export function splitOptions(text: string): { text: string; options: RowOptions } {
  const m = text.match(OPTIONS);
  if (!m) return { text, options: {} };
  return { text: text.slice(0, m.index), options: Object.fromEntries(m[1].trim().split(/\s+/).map((o) => [o.slice(0, o.indexOf("=")), o.slice(o.indexOf("=") + 1)])) };
}

export const withOptions = (text: string, options: RowOptions) => {
  const all = Object.entries(options).filter(([, v]) => v);
  return all.length ? `${text}${text ? " " : ""}{${all.map(([k, v]) => `${k}=${v}`).join(" ")}}` : text;
};

/** `- a | b | c` → ["a", "b", "c"] */
export const rowCells = (r: string) => splitOptions(r).text.replace(/^\s*[-*]\s+/, "").split("|").map((x) => x.trim());

export const rowOptions = (r: string) => splitOptions(r).options;

/** Strip list markers, checkbox and options from a list row. */
export const listText = (r: string) => splitOptions(r).text.replace(/^\s*([-*]|\d+\.)\s+(\[[ x]\]\s*)?/i, "");

/** How deep each item of a list is, and its number among the items beside it. */
export function listLevels(rows: string[]): { level: number; n: number }[] {
  const open: { indent: number; n: number }[] = [];
  return rows.map((r) => {
    const indent = r.match(/^\s*/)![0].replaceAll("\t", "    ").length;
    while (open.length > 1 && indent < open[open.length - 1].indent) open.pop();
    const top = open[open.length - 1];
    // One space more is a slip, not a level.
    if (!top || (indent > top.indent + 1 && open.length < 4)) open.push({ indent, n: 1 });
    else top.n++;
    return { level: open.length - 1, n: open[open.length - 1].n };
  });
}

/** `accent` or a hex colour, as a hex colour. Anything else is no colour. */
export const rowColor = (options: RowOptions, accent: string): string | undefined => {
  const c = options.color;
  if (c === "accent") return accent;
  if (/^#[0-9a-f]{6}$/i.test(c ?? "")) return c;
  return /^#[0-9a-f]{3}$/i.test(c ?? "") ? `#${[...c!.slice(1)].map((x) => x + x).join("")}` : undefined;
};

/** Cards that show what someone said, with who said it. */
export const isQuote = (b: Pick<Block, "args">) => /^quote/.test(b.args?.style ?? "");

/** In quote cards the icon or picture can be left out: `- Name, Role | What they said`. */
export const quoteCells = (row: string) => {
  const cells = rowCells(row);
  const from = cells.length < 3 ? 0 : 1;
  return { from, face: from ? cells[0] : "", who: cells[from] ?? "", text: cells[from + 1] ?? "" };
};

/** Widths of a table's columns, relative to each other: `| Name {w=2} | Role |`. */
export const columnWidths = (head: string[]) => head.map((h) => Math.max(0.2, Math.min(12, +(rowOptions(h).w ?? 1) || 1)));
