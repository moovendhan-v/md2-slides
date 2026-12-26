import { follow } from "./bend";
import type { ArchEdge, ArchGroup, EdgeKind } from "./parse";
import { DX, DY, jointAt, jointsOf, type Anchor, type Joint } from "./anchors";
import { GRID, monoWidth, ROLE, TILE, type Placed, type Rect } from "./layout";

/**
 * Arrows with right angles, found one after the other on a grid: around tiles and text, with few
 * bends, and away from arrows that are already there. Arrows of one kind from (or to) the same
 * thing may share their way.
 */

export interface Route {
  /** Its place in the list of arrows. */
  edge: number;
  /** What it joins: ids of nodes or groups. */
  from: string;
  to: string;
  kind: EdgeKind;
  both: boolean;
  points: [number, number][];
  label?: { text: string; x: number; y: number; w: number; h: number };
}

const MARGIN = 40;
const TURN = 9;
const HARD = 1e6;

/** `x` and `y` are cells: the first one outside the thing. */
type Port = Joint;

class Heap {
  private a: [number, number][] = [];
  get size() {
    return this.a.length;
  }
  push(k: number, v: number) {
    const a = this.a;
    let i = a.push([k, v]) - 1;
    while (i && a[(i - 1) >> 1][0] > a[i][0]) {
      const p = (i - 1) >> 1;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop(): [number, number] {
    const a = this.a;
    const top = a[0];
    const last = a.pop()!;
    if (a.length) {
      a[0] = last;
      for (let i = 0; ; ) {
        let c = 2 * i + 1;
        if (c >= a.length) break;
        if (c + 1 < a.length && a[c + 1][0] < a[c][0]) c++;
        if (a[c][0] >= a[i][0]) break;
        [a[c], a[i]] = [a[i], a[c]];
        i = c;
      }
    }
    return top;
  }
}

const overlap = (a: Rect, b: Rect) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/** `faults`: how much there is to dislike, like crossing arrows and labels something runs through. */
export function routeArch(placed: Placed, edges: ArchEdge[]): { routes: Route[]; faults: number } {
  let faults = 0;
  const W = Math.round((placed.w + 2 * MARGIN) / GRID) + 1;
  const H = Math.round((placed.h + 2 * MARGIN) / GRID) + 1;
  const gx = (x: number) => Math.round((x + MARGIN) / GRID);
  const gy = (y: number) => Math.round((y + MARGIN) / GRID);
  const at = (x: number, y: number) => y * W + x;
  const px = (x: number) => x * GRID - MARGIN;

  /** Cost of standing on a cell. */
  const base = new Float32Array(W * H);
  /** Extra cost of moving along a box's edge: [sideways, up or down]. */
  const border = [new Float32Array(W * H), new Float32Array(W * H)];
  const fill = (r: Rect, cost: number) => {
    const [x0, x1] = [Math.max(0, Math.ceil((r.x + MARGIN) / GRID)), Math.min(W - 1, Math.floor((r.x + r.w + MARGIN) / GRID))];
    const [y0, y1] = [Math.max(0, Math.ceil((r.y + MARGIN) / GRID)), Math.min(H - 1, Math.floor((r.y + r.h + MARGIN) / GRID))];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) base[at(x, y)] = Math.max(base[at(x, y)], cost);
  };
  /** What labels must not cover. */
  const solid: Rect[] = [];
  for (const n of placed.nodes) {
    const tile = { x: n.cx - TILE / 2, y: n.cy - TILE / 2, w: TILE, h: TILE };
    const text = { x: n.cx - n.textW / 2 - 4, y: n.cy + TILE / 2, w: n.textW + 8, h: n.h - TILE };
    fill(tile, HARD);
    fill(text, HARD);
    solid.push(tile, text);
  }
  for (const g of placed.groups) {
    const head = { x: g.x + 8, y: g.y + 8, w: g.headW + 8, h: 28 };
    fill(head, HARD);
    solid.push(head);
    for (let x = gx(g.x); x <= gx(g.x + g.w); x++) for (const y of [gy(g.y), gy(g.y + g.h)]) for (const d of [-1, 0, 1]) border[0][at(x, y + d)] += d ? 3 : 25;
    for (let y = gy(g.y); y <= gy(g.y + g.h); y++) for (const x of [gx(g.x), gx(g.x + g.w)]) for (const d of [-1, 0, 1]) border[1][at(x + d, y)] += d ? 3 : 25;
  }

  const node = new Map(placed.nodes.map((n) => [n.node.id, n]));
  const box = new Map(placed.groups.map((g) => [g.group.id, g]));
  const inside = new Map<string, string[]>();
  const walk = (g: ArchGroup, path: string[]) => {
    inside.set(g.id, path);
    for (const c of g.children) {
      if (c.kind === "group") walk(c, [...path, c.id]);
      else inside.set(c.id, path);
    }
  };
  for (const g of placed.groups.filter((x) => x.depth === 0)) walk(g.group, [g.group.id]);

  const portsOf = (id: string, at?: Anchor): Port[] => {
    const thing = node.get(id) ?? box.get(id)!;
    return (at ? [jointAt(thing, at)] : jointsOf(thing)).map((j) => ({ ...j, x: gx(j.x) + DX[j.out], y: gy(j.y) + DY[j.out] }));
  };

  /** Which arrows already run through a cell: [sideways, up or down]. */
  const used: (number[] | undefined)[][] = [new Array(W * H), new Array(W * H)];
  const labels: Rect[] = [];
  const friends = (i: number, j: number) => {
    const [a, b] = [edges[i], edges[j]];
    return a.kind === b.kind && !a.both && !b.both && (a.from === b.from || a.to === b.to);
  };

  const find = (i: number, pinned = true): { points: [number, number][]; cells: [number, number, number][] } | null => {
    const e = edges[i];
    const own = new Set([...(inside.get(e.from) ?? []), ...(inside.get(e.to) ?? [])]);
    const foreign = new Uint8Array(W * H);
    for (const g of placed.groups) {
      if (own.has(g.group.id)) continue;
      const self = g.group.id === e.from || g.group.id === e.to;
      for (let y = gy(g.y); y <= gy(g.y + g.h); y++) for (let x = gx(g.x); x <= gx(g.x + g.w); x++) foreign[at(x, y)] = self ? 200 : Math.max(3, foreign[at(x, y)]);
    }
    // An end that is a box: stay out of it.
    for (const id of [e.from, e.to]) {
      const g = box.get(id);
      if (g) for (let y = gy(g.y); y <= gy(g.y + g.h); y++) for (let x = gx(g.x); x <= gx(g.x + g.w); x++) foreign[at(x, y)] = 200;
    }
    // Without a label it follows its friends as long as it can; with one it soon needs a line of its own.
    const known = new Float32Array(W * H * 2);
    const share = e.label ? 0.4 : -0.3;
    const cost = (x: number, y: number, dir: number) => {
      const k = at(x, y) * 2 + (dir % 2);
      // 0 = not worked out yet.
      return known[k] || (known[k] = work(at(x, y), dir % 2));
    };
    const work = (c: number, axis: number) => {
      if (base[c] >= HARD) return HARD;
      let v = 1 + base[c] + foreign[c] + border[axis][c];
      for (const j of used[axis][c] ?? []) v += friends(i, j) ? share : 60;
      if (used[1 - axis][c]?.some((j) => !friends(i, j))) v += 7;
      const side = axis ? 1 : W;
      for (const s of [c - side, c + side]) if (used[axis][s]?.some((j) => !friends(i, j))) v += 4;
      return Math.max(0.2, v);
    };
    const free = (p: Port) => p.x >= 0 && p.y >= 0 && p.x < W && p.y < H && base[at(p.x, p.y)] < HARD;
    const starts = portsOf(e.from, pinned ? e.fromAt : undefined).filter(free);
    const ends = portsOf(e.to, pinned ? e.toAt : undefined).filter(free);
    const goal = new Map<number, Port>();
    for (const p of ends) goal.set(at(p.x, p.y) * 4 + ((p.out + 2) % 4), p);
    const [ex0, ex1] = [Math.min(...ends.map((p) => p.x)), Math.max(...ends.map((p) => p.x))];
    const [ey0, ey1] = [Math.min(...ends.map((p) => p.y)), Math.max(...ends.map((p) => p.y))];
    const guess = (x: number, y: number) => 0.7 * (Math.max(ex0 - x, 0, x - ex1) + Math.max(ey0 - y, 0, y - ey1));
    const dist = new Float64Array(W * H * 4).fill(Infinity);
    const prev = new Int32Array(W * H * 4).fill(-1);
    const from = new Map<number, Port>();
    const heap = new Heap();
    for (const p of starts) {
      const s = at(p.x, p.y) * 4 + p.out;
      const d = p.cost + cost(p.x, p.y, p.out);
      if (d >= HARD || d >= dist[s]) continue;
      dist[s] = d;
      from.set(s, p);
      heap.push(d + guess(p.x, p.y), s);
    }
    let end = -1;
    let bestEnd = Infinity;
    while (heap.size) {
      const [f, s] = heap.pop();
      if (f >= bestEnd) break;
      const dir = s % 4;
      const c = (s - dir) / 4;
      const x = c % W;
      const y = (c - x) / W;
      if (f > dist[s] + guess(x, y) + 1e-6) continue;
      const g = goal.get(s);
      if (g && dist[s] + g.cost < bestEnd) [bestEnd, end] = [dist[s] + g.cost, s];
      for (const t of [0, 1, 3]) {
        const d = (dir + t) % 4;
        const [nx, ny] = [x + DX[d], y + DY[d]];
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        // Turning on the spot costs, then a step.
        const step = cost(nx, ny, d);
        if (step >= HARD) continue;
        const ns = at(nx, ny) * 4 + d;
        const nd = dist[s] + step + (t ? TURN + (cost(x, y, d) - 1) : 0);
        if (nd < dist[ns]) {
          dist[ns] = nd;
          prev[ns] = s;
          heap.push(nd + guess(nx, ny), ns);
        }
      }
    }
    if (end < 0) return null;
    const cells: [number, number, number][] = [];
    let s = end;
    for (; s >= 0; s = prev[s]) {
      const c = Math.floor(s / 4);
      cells.unshift([c % W, Math.floor(c / W), s % 4]);
      if (prev[s] < 0) break;
    }
    const a = from.get(s)!;
    const b = goal.get(end)!;
    const raw: [number, number][] = [[a.px, a.py], ...cells.map(([x, y]) => [px(x), px(y)] as [number, number]), [b.px, b.py]];
    const points = raw.filter((p, k) => k === 0 || k === raw.length - 1 || !((raw[k - 1][0] === p[0] && p[0] === raw[k + 1][0]) || (raw[k - 1][1] === p[1] && p[1] === raw[k + 1][1])));
    return { points, cells };
  };

  const placeLabel = (i: number, text: string, points: [number, number][]) => {
    const w = monoWidth(text) + 6;
    const h = ROLE.line;
    let best: Rect | null = null;
    let least = Infinity;
    let touched = false;
    for (let k = 0; k + 1 < points.length; k++) {
      const [[x1, y1], [x2, y2]] = [points[k], points[k + 1]];
      const flat = y1 === y2;
      const len = Math.abs(x2 - x1) + Math.abs(y2 - y1);
      for (const t of [0.5, 0.35, 0.65, 0.2, 0.8]) {
        const [mx, my] = [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t];
        for (const side of [0, 1]) {
          const r = flat ? { x: mx - w / 2, y: side ? my + 4 : my - h - 4, w, h } : { x: side ? mx - w - 6 : mx + 6, y: my - h / 2, w, h };
          let hit = 0;
          let v = side * 3 + Math.abs(t - 0.5) * 12 - Math.min(len, 160) / 12;
          if (flat && len < w + 14) v += (w + 14 - len) * 1.5;
          if (!flat && len < h + 8) v += 30;
          for (const s of solid) hit += overlap(r, s) * 2;
          for (const s of labels) hit += overlap(r, s) * 2;
          if (r.x < -MARGIN || r.y < -MARGIN) v += 200;
          // Other arrows through the label, and the edges of boxes.
          for (let y = gy(r.y - 2); y <= gy(r.y + h + 2); y++)
            for (let x = gx(r.x); x <= gx(r.x + w); x++) {
              const c = at(x, y);
              for (const axis of [0, 1]) if (used[axis][c]?.some((j) => j !== i)) hit += 16;
              if (border[0][c] >= 25 || border[1][c] >= 25) v += 2;
            }
          // On a way shared with another arrow it would not be clear whose label it is.
          const c = at(gx(mx), gy(my));
          if (used[flat ? 0 : 1][c]?.some((j) => j !== i)) v += 60;
          v += hit;
          if (v < least) [least, best, touched] = [v, r, hit > 8];
        }
      }
    }
    if (touched) faults++;
    return best!;
  };

  const far = (e: ArchEdge) => {
    const c = (id: string) => {
      const n = node.get(id);
      const g = box.get(id);
      return n ? [n.cx, n.cy] : [g!.x + g!.w / 2, g!.y + g!.h / 2];
    };
    const [a, b] = [c(e.from), c(e.to)];
    return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + (a[0] !== b[0] && a[1] !== b[1] ? 200 : 0);
  };
  const order = edges.map((_, i) => i).sort((a, b) => Number(edges[b].kind === "main") - Number(edges[a].kind === "main") || far(edges[a]) - far(edges[b]) || a - b);
  const found = new Map<number, [number, number][]>();
  const drawn = new Set<number>();
  // Lines moved by hand are as they were left, while that still fits; the others go around them.
  for (const i of order) {
    const { from, to, fromAt, toAt, path } = edges[i];
    if (!path || !fromAt || !toAt) continue;
    const [a, b] = [jointAt(node.get(from) ?? box.get(from)!, fromAt), jointAt(node.get(to) ?? box.get(to)!, toAt)];
    const way = follow({ x: a.px, y: a.py, out: a.out }, { x: b.px, y: b.py, out: b.out }, path);
    if (!way) continue;
    drawn.add(i);
    found.set(i, way.map((p) => [p.x, p.y]));
    way.slice(1).forEach((p, k) => {
      const q = way[k];
      const [x0, x1, y0, y1] = [gx(Math.min(p.x, q.x)), gx(Math.max(p.x, q.x)), gy(Math.min(p.y, q.y)), gy(Math.max(p.y, q.y))];
      const m = used[y0 === y1 ? 0 : 1];
      for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) (m[at(x, y)] ??= []).push(i);
    });
  }
  for (const i of order) {
    if (drawn.has(i)) continue;
    // When something stands right in front of the place it was given, any other will do.
    const r = find(i) ?? find(i, false);
    if (!r) {
      faults += 5;
      continue;
    }
    for (const [x, y, d] of r.cells) if (used[1 - (d % 2)][at(x, y)]?.some((j) => !friends(i, j))) faults += 0.3;
    found.set(i, r.points);
    for (const [x, y, d] of r.cells) {
      const m = used[d % 2];
      (m[at(x, y)] ??= []).push(i);
    }
    // Corners belong to both directions.
    r.cells.forEach(([x, y, d], k) => {
      const next = r.cells[k + 1];
      if (next && next[2] % 2 !== d % 2) {
        const m = used[next[2] % 2];
        (m[at(x, y)] ??= []).push(i);
      }
    });
  }
  const out: Route[] = [];
  edges.forEach((e, i) => {
    const points = found.get(i);
    if (!points) return;
    const route: Route = { from: e.from, to: e.to, kind: e.kind, both: !!e.both, points, edge: i };
    if (e.label) {
      const r = placeLabel(i, e.label, points);
      labels.push(r);
      route.label = { text: e.label, ...r };
    }
    out.push(route);
  });
  return { routes: out, faults };
}
