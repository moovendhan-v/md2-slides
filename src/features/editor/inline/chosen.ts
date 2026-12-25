import type { Block, Deck, Slide } from "@/engine/types";
import type { Chosen } from "@/components/slide/render-context";

/** What the chosen place holds in the deck as it is now; null when it is gone. */
export interface Target {
  slide: Slide;
  index: number;
  /** The block, or the page of it that is shown. */
  block?: Block;
  /** The row counted in the whole block, if it is there. */
  row?: number;
  col?: number;
}

export function findChosen(deck: Deck, at: Chosen | null, current: number): Target | null {
  if (!at) return null;
  const here = (i: number): Target | null => {
    const slide = deck.slides[i];
    if (!slide || slide.imported) return null;
    if (at.part) return slide.startLine === at.line && slide[at.part] ? { slide, index: i } : null;
    let first: Target | null = null;
    for (const block of slide.groups.flat()) {
      if ((block.source ?? block).line !== at.line) continue;
      const from = block.rowOffset ?? 0;
      const n = (block.type === "table" ? block.tableRows : block.rows)?.length ?? 0;
      if (at.row !== undefined && (at.row < 0 || (at.row >= from && at.row < from + n))) return { slide, index: i, block, row: at.row, col: at.col };
      first ??= { slide, index: i, block };
    }
    return first;
  };
  // The page in view first: a long block goes on over several.
  const order = [current, ...deck.slides.keys()];
  const found = order.map(here).filter((t): t is Target => !!t);
  return found.find((t) => t.row === at.row) ?? found[0] ?? null;
}

/** How many rows the whole block has. */
export const rowCount = (b: Block) => {
  const w = b.source ?? b;
  return (w.type === "table" ? w.tableRows : w.rows)?.length ?? 0;
};
