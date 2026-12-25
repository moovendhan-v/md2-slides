import type { Block } from "@/engine/types";
import { rowOptions } from "./rows";

export interface CardGrid {
  cols: number;
  /** Rows of the grid, once every card has its place. */
  lines: number;
  cards: { w: number; h: number }[];
}

const MAX_COLS = 4;
export const MAX_CARD_H = 3;

const whole = (v: string | undefined, max: number) => Math.max(1, Math.min(max, Math.round(+(v ?? 1)) || 1));

/** Rows needed when the cards fill the grid the way CSS does (`grid-auto-flow: dense`). */
function linesFor(cards: { w: number; h: number }[], cols: number) {
  const taken: boolean[][] = [];
  const free = (y: number, x: number, c: { w: number; h: number }) => {
    for (let i = 0; i < c.h; i++) for (let j = 0; j < c.w; j++) if (taken[y + i]?.[x + j]) return false;
    return true;
  };
  for (const c of cards) {
    let done = false;
    for (let y = 0; !done; y++)
      for (let x = 0; x + c.w <= cols && !done; x++) {
        if (!free(y, x, c)) continue;
        for (let i = 0; i < c.h; i++) for (let j = 0; j < c.w; j++) (taken[y + i] ??= [])[x + j] = true;
        done = true;
      }
  }
  return taken.length;
}

/** How cards of different sizes are laid out. Without `cols=`, the number of columns that leaves the fewest gaps. */
export function cardGrid(block: Pick<Block, "rows" | "args">): CardGrid {
  const rows = block.rows ?? [];
  const n = rows.length;
  const plain = Math.min(n, n === 4 ? 2 : 3) || 1;
  const set = +(block.args?.cols ?? 0);
  const size = rows.map((r) => {
    const o = rowOptions(r);
    return { w: whole(o.w, set || MAX_COLS), h: whole(o.h, MAX_CARD_H) };
  });
  if (set || size.every((c) => c.w === 1 && c.h === 1)) {
    const cols = set || plain;
    return { cols, lines: linesFor(size, cols), cards: size };
  }
  const area = size.reduce((a, c) => a + c.w * c.h, 0);
  let best: CardGrid | undefined;
  let gaps = Infinity;
  for (let cols = Math.max(1, ...size.map((c) => c.w)); cols <= Math.max(MAX_COLS - 1, ...size.map((c) => c.w)); cols++) {
    const lines = linesFor(size, cols);
    const g = cols * lines - area;
    if (g < gaps || (g === gaps && lines < best!.lines)) [best, gaps] = [{ cols, lines, cards: size }, g];
  }
  return best!;
}
