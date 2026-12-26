import { ANCHORS, jointAt, type Anchor } from "./anchors";
import { bend, canBend, follow, stepsOf, type End, type Point } from "./bend";
import { GRID, layoutArch, shiftPlaced, type PlacedGroup, type PlacedNode } from "./layout";
import { parseArch, type ArchItem, type ArchProblem } from "./parse";
import { routeArch, type Route } from "./route";

export { FRAME, GRID, NAME, ROLE, TILE, scaleFor } from "./layout";
export { ANCHORS, jointAt, type Anchor } from "./anchors";
export { canBend, heldPiece, pieceAt, type Point } from "./bend";
export { parseArch } from "./parse";
export type { ArchProblem } from "./parse";

export interface Diagram {
  /** Size of the whole, in the diagram's own pixels. Everything lies between 0 and w, 0 and h. */
  w: number;
  h: number;
  nodes: PlacedNode[];
  groups: PlacedGroup[];
  routes: Route[];
  problems: ArchProblem[];
}

const cache = new Map<string, Diagram>();

/** A ```arch block, placed and routed. The same text always gives the same diagram. */
export function archDiagram(code: string[]): Diagram {
  const key = code.join("\n");
  const hit = cache.get(key);
  if (hit) return hit;
  const arch = parseArch(code);
  let d: Diagram = { w: 0, h: 0, nodes: [], groups: [], routes: [], problems: arch.problems };
  if (arch.root.children.length) {
    // The arrows decide between the best few layouts.
    let best = -1;
    const loose = arch.edges.map((e) => ({ ...e, fromAt: undefined, toAt: undefined, path: undefined }));
    for (const { score, ...placed } of layoutArch(arch).slice(0, 5)) {
      if (score <= best) break;
      const { routes, faults } = routeArch(placed, loose);
      const v = score * 0.9 ** faults;
      if (v > best) {
        best = v;
        d = { ...placed, routes, problems: arch.problems };
      }
    }
    // Moving one thing, or the end of an arrow, by hand never rearranges the others: the best layout is chosen without it.
    if (hasMove(arch.root) || arch.edges.some((e) => e.fromAt || e.toAt)) {
      const under = arch.edges.flatMap((e) => [...(e.fromAt?.startsWith("top") ? [e.from] : []), ...(e.toAt?.startsWith("top") ? [e.to] : [])]);
      const placed = shiftPlaced(d, arch.root, new Set(under));
      d = { ...placed, routes: routeArch(placed, arch.edges).routes, problems: arch.problems };
    }
    d = crop(d);
  }
  if (cache.size > 60) cache.delete(cache.keys().next().value!);
  cache.set(key, d);
  return d;
}

/** What is written about a line that was moved by hand. */
export interface Way {
  fromAt: Anchor;
  toAt: Anchor;
  path?: number[];
}

/** One piece of an arrow moved sideways: where its line then goes, and how that is written. Null when it cannot go there. */
export function bendRoute(d: Diagram, route: Route, own: { fromAt?: Anchor; toAt?: Anchor }, piece: number, by: Point): { points: Point[]; way: Way } | null {
  const now = route.points.map(([x, y]) => ({ x, y }));
  if (!canBend(now) || !now[piece + 1]) return null;
  const points = bend(now, piece, by);
  const thing = (id: string) => d.nodes.find((n) => n.node.id === id) ?? d.groups.find((g) => g.group.id === id)!;
  const end = (id: string, at: Anchor): End => {
    const { px, py, out } = jointAt(thing(id), at);
    return { x: px, y: py, out };
  };
  /** The place it already is at, or nearly. */
  const near = (id: string, p: Point, next: Point) => {
    const flat = Math.abs(p.y - next.y) < 0.01;
    const far = (at: Anchor) => Math.hypot(end(id, at).x - p.x, end(id, at).y - p.y);
    return ANCHORS.filter((at) => /^(left|right)/.test(at) === flat).reduce((a, b) => (far(b) < far(a) ? b : a));
  };
  const fromAt = own.fromAt ?? near(route.from, points[0], points[1]);
  const toAt = own.toAt ?? near(route.to, points[points.length - 1], points[points.length - 2]);
  const [a, b] = [end(route.from, fromAt), end(route.to, toAt)];
  let path = stepsOf(points);
  // Straight, but its ends are not on one line: it needs a corner on the way.
  if (points.length === 2 && !follow(a, b, path)) path = [Math.round((a.out % 2 ? b.y - a.y : b.x - a.x) / 2 / GRID)];
  const line = follow(a, b, path);
  return line && { points: line, way: { fromAt, toAt, path: path.length ? path : undefined } };
}

const hasMove = (item: ArchItem): boolean => !!item.move || (item.kind === "group" && item.children.some(hasMove));

/** Arrows and labels can reach past the things they join: move everything so it starts at 0. */
function crop(d: Diagram): Diagram {
  let [x0, y0, x1, y1] = [0, 0, d.w, d.h];
  const see = (x: number, y: number) => ([x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)]);
  for (const r of d.routes) {
    for (const [x, y] of r.points) {
      see(x - 2, y - 2);
      see(x + 2, y + 2);
    }
    if (r.label) {
      see(r.label.x, r.label.y);
      see(r.label.x + r.label.w, r.label.y + r.label.h);
    }
  }
  const move = <T extends { x: number; y: number }>(o: T): T => ({ ...o, x: o.x - x0, y: o.y - y0 });
  return {
    ...d,
    w: x1 - x0,
    h: y1 - y0,
    nodes: d.nodes.map((n) => ({ ...move(n), cx: n.cx - x0, cy: n.cy - y0 })),
    groups: d.groups.map(move),
    routes: d.routes.map((r) => ({ ...r, points: r.points.map(([x, y]) => [x - x0, y - y0]), label: r.label && move(r.label) })),
  };
}
