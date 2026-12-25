import { square, tidy, tsvGrid, type Grid } from "@/domain/source/paste-table";

const hidden = (el: HTMLElement) => el.style.display === "none" || el.hidden;

/** Text of a cell: line breaks and paragraphs are spaces, the source's own line breaks too. */
function textOf(cell: Element): string {
  cell.querySelectorAll("br, p, div, li").forEach((el) => el.before(" "));
  cell.querySelectorAll("style, script, svg").forEach((el) => el.remove());
  return cell.textContent ?? "";
}

/** Selectors Excel makes bold: it says so in a style sheet, not at the cell. */
function boldClasses(doc: Document): Set<string> {
  const css = [...doc.querySelectorAll("style")].map((s) => s.textContent).join("\n");
  return new Set([...css.matchAll(/\.([\w-]+)\s*\{([^}]*)\}/g)].filter((m) => /font-weight:\s*(bold|[6-9]00)/i.test(m[2])).map((m) => m[1]));
}

/** The table in copied HTML, if that is all there is: an article with a table in it stays text. */
function htmlGrid(html: string): Grid | null {
  if (!/<table/i.test(html)) return null;
  // Not shown and not run: nothing in it is loaded.
  const doc = new DOMParser().parseFromString(html, "text/html");
  const tables = [...doc.querySelectorAll("table")].filter((t) => !t.parentElement?.closest("table"));
  const [table] = tables;
  if (tables.length !== 1 || table.querySelector("table")) return null;
  const around = doc.body.cloneNode(true) as HTMLElement;
  around.querySelectorAll("table, style, script, meta").forEach((el) => el.remove());
  if (around.textContent?.trim()) return null;
  const classes = boldClasses(doc);
  const isBold = (el: HTMLElement) =>
    /^(bold|[6-9]00)$/.test(el.style.fontWeight) || [...el.classList].some((c) => classes.has(c)) || (el.children.length === 1 && /^(B|STRONG)$/.test(el.children[0].tagName) && el.children[0].textContent?.trim() === el.textContent?.trim());
  const rows: string[][] = [];
  const bold: boolean[][] = [];
  [...table.rows].filter((r) => !hidden(r)).forEach((tr, i) => {
    rows[i] ??= [];
    bold[i] ??= [];
    let col = 0;
    for (const cell of tr.cells) {
      if (hidden(cell)) continue;
      // Taken by a merged cell of a row above.
      while (rows[i][col] !== undefined) col++;
      const [across, down] = [Math.min(cell.colSpan, 50), Math.min(cell.rowSpan || 1, 200)];
      const strong = isBold(cell);
      const text = textOf(cell);
      for (let y = 0; y < down; y++) {
        for (let x = 0; x < across; x++) {
          (rows[i + y] ??= [])[col + x] = x || y ? "" : text;
          (bold[i + y] ??= [])[col + x] = strong;
        }
      }
      col += across;
    }
  });
  return rows.length ? square(Array.from(rows, (r) => Array.from(r ?? [], (c) => c ?? "")), Array.from(bold, (r) => Array.from(r ?? [], (b) => b ?? false))) : null;
}

/**
 * The cells on the clipboard, or null when it holds something else. `plain`: also take text with tabs that came
 * without formatting, as from a terminal or a database tool.
 */
export function cellsIn(data: DataTransfer | null, plain = true): Grid | null {
  const html = data?.getData("text/html") ?? "";
  const grid = html ? htmlGrid(html) : plain ? tsvGrid(data?.getData("text/plain") ?? "") : null;
  return grid && tidy(grid).rows.length ? grid : null;
}
