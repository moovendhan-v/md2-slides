import { GRID, TILE, type PlacedGroup, type PlacedNode } from "./layout";

/**
 * Where an arrow can join a thing. By itself it takes what suits it best; `Name @top` in an arrow
 * holds it to one side, and `Name @top-left` to a place on that side.
 */
export const ANCHORS = ["right", "right-top", "right-bottom", "left", "left-top", "left-bottom", "bottom", "bottom-left", "bottom-right", "top", "top-left", "top-right"] as const;
export type Anchor = (typeof ANCHORS)[number];
export const isAnchor = (s: string): s is Anchor => (ANCHORS as readonly string[]).includes(s);

/** Right, down, left, up. */
export const DX = [1, 0, -1, 0];
export const DY = [0, 1, 0, -1];

export interface Joint {
  /** On the edge of the thing. */
  x: number;
  y: number;
  /** Direction away from the thing. */
  out: number;
  cost: number;
  /** Where the line starts: a little away from the edge. */
  px: number;
  py: number;
}

const MIDDLE = 16;

/** Every place an arrow can join it. */
export function jointsOf(t: PlacedNode | PlacedGroup): Joint[] {
  const out: Joint[] = [];
  const away = "node" in t ? 5 : 3;
  const add = (x: number, y: number, dir: number, cost: number) => out.push({ x, y, out: dir, cost, px: x + DX[dir] * away, py: y + DY[dir] * away });
  if ("node" in t) {
    for (const [d, c] of [[0, 0], [-MIDDLE, 5], [MIDDLE, 5]]) {
      add(t.cx + TILE / 2, t.cy + d, 0, c);
      add(t.cx - TILE / 2, t.cy + d, 2, c);
      add(t.cx + d, t.y + t.h, 1, c + 3);
      add(t.cx + d, t.cy - TILE / 2, 3, c + 3);
    }
    return out;
  }
  for (let y = t.y + 48; y <= t.y + t.h - 16; y += GRID) {
    const c = Math.abs(y - t.y - t.h / 2) / 40;
    add(t.x + t.w, y, 0, c);
    add(t.x, y, 2, c);
  }
  for (let x = t.x + 16; x <= t.x + t.w - 16; x += GRID) {
    const c = 3 + Math.abs(x - t.x - t.w / 2) / 40;
    add(x, t.y + t.h, 1, c);
    add(x, t.y, 3, c);
  }
  return out;
}

/** The place with this name. */
export function jointAt(t: PlacedNode | PlacedGroup, at: Anchor): Joint {
  const [side, to] = at.split("-");
  const dir = ["right", "bottom", "left", "top"].indexOf(side);
  const part = to === "left" || to === "top" ? -1 : to ? 1 : 0;
  const node = "node" in t;
  const want = dir % 2 ? (node ? t.cx + part * MIDDLE : t.x + t.w * (0.5 + part * 0.25)) : node ? t.cy + part * MIDDLE : t.y + t.h * (0.5 + part * 0.25);
  const off = (j: Joint) => Math.abs((dir % 2 ? j.x : j.y) - want);
  return jointsOf(t).filter((j) => j.out === dir).reduce((a, b) => (off(b) < off(a) ? b : a));
}
