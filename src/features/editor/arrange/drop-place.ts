import type { Block, Deck } from "@/engine/types";
import { MAX_COLUMNS, type Place } from "@/domain/source/arrange";

/** Where a block that is let go would land, and what to show for it. */
export interface Drop {
  place: Place;
  target?: Block;
  /** The line (or slide) to light up, in pixels of the window. */
  mark: { x: number; y: number; w: number; h: number };
  kind: "line" | "column" | "slide";
  label: string;
}

const box = (r: DOMRect) => ({ x: r.left, y: r.top, w: r.width, h: r.height });
const between = (v: number, a: number, b: number) => Math.max(a - v, 0, v - b);

/** The slide under the pointer: a large one, or one of the small pages. */
function slideAt(x: number, y: number) {
  for (const el of document.elementsFromPoint(x, y)) {
    const at = el.closest<HTMLElement>("[data-slide-drop], [data-page-drop]");
    if (at) return { el: at, index: +(at.dataset.slideDrop ?? at.dataset.pageDrop)! };
  }
  return null;
}

/** `moving`: the line of the block that is being dragged, if it is one of the deck. */
export function dropAt(deck: Deck, x: number, y: number, moving?: number): Drop | null {
  const hit = slideAt(x, y);
  const slide = hit && deck.slides[hit.index];
  if (!slide || slide.imported) return null;
  const end = { place: { slide: slide.startLine }, mark: box(hit.el.getBoundingClientRect()), kind: "slide" as const, label: `Put on slide ${hit.index + 1}` };
  // A slide on its way out, or with a layout of its own, has no blocks to go between.
  const columns = [...hit.el.querySelectorAll<HTMLElement>("[data-column]")].filter((c) => !c.closest("[inert]") && c.getBoundingClientRect().width > 0);
  if (!columns.length) return end;
  const near = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    return between(x, r.left, r.right) + between(y, r.top, r.bottom);
  };
  const column = columns.reduce((a, b) => (near(b) < near(a) ? b : a));
  const all = [...column.querySelectorAll<HTMLElement>(":scope > [data-block]")];
  const byLine = (el: HTMLElement) => {
    const b = slide.groups.flat().find((g) => (g.source ?? g).line === +el.dataset.block!);
    return b && (b.source ?? b);
  };
  const c = column.getBoundingClientRect();
  // At the side of a column there is room for one more, unless the block is all there is in this one.
  const edge = Math.min(48, c.width * 0.16);
  const side = x < c.left + edge ? "left" : x > c.right - edge ? "right" : null;
  const alone = all.length === 1 && +all[0].dataset.block! === moving;
  // Moving the only block of another column leaves as many columns as there were.
  const closes = columns.some((k) => k.querySelectorAll(":scope > [data-block]").length === 1 && k.querySelector(`:scope > [data-block="${moving}"]`));
  if (side && !alone && (columns.length < MAX_COLUMNS || closes) && between(y, c.top, c.bottom) < 40) {
    const target = all.map(byLine).find((b) => b && b.line !== moving);
    const right = side === "right";
    const next = columns[columns.indexOf(column) + (right ? 1 : -1)]?.getBoundingClientRect();
    const at = right ? (next ? (c.right + next.left) / 2 : c.right + 8) : next ? (next.right + c.left) / 2 : c.left - 8;
    if (target) return { place: { line: target.line, side }, target, mark: { x: at - 2, y: c.top, w: 4, h: c.height }, kind: "column", label: "New column" };
  }
  const i = all.findIndex((el) => y < el.getBoundingClientRect().top + el.getBoundingClientRect().height / 2);
  const el = i < 0 ? all[all.length - 1] : all[i];
  const target = el && byLine(el);
  if (!target) return end;
  const r = el.getBoundingClientRect();
  const other = i < 0 ? undefined : all[i - 1]?.getBoundingClientRect();
  const at = i < 0 ? r.bottom + 6 : other ? (other.bottom + r.top) / 2 : r.top - 6;
  return { place: { line: target.line, side: i < 0 ? "after" : "before" }, target, mark: { x: c.left, y: at - 2, w: c.width, h: 4 }, kind: "line", label: "Put here" };
}
