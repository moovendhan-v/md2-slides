import type { Arch, ArchEdge, ArchGroup, ArchItem, ArchNode } from "./parse";

/**
 * Where everything goes. Each box is arranged on its own, from the inside out: what points comes
 * before what it points at, and things that are joined line up so their arrow is straight.
 * All positions are multiples of GRID, which the arrows are routed on.
 */

export const GRID = 8;
export const TILE = 64;
const PAD = 24;
const HEAD = 48;
/** Text sizes, in the diagram's own pixels. */
export const NAME = { size: 17, line: 22 };
export const ROLE = { size: 13, line: 17 };

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PlacedNode extends Rect {
  node: ArchNode;
  /** The name, broken into at most two lines. */
  lines: string[];
  /** Middle of the tile. */
  cx: number;
  cy: number;
  /** Width of the text under the tile. */
  textW: number;
}

export interface PlacedGroup extends Rect {
  group: ArchGroup;
  depth: number;
  headW: number;
}

export interface Placed {
  w: number;
  h: number;
  nodes: PlacedNode[];
  groups: PlacedGroup[];
}

const up = (v: number, to: number) => Math.ceil(v / to) * to;
const snap = (v: number) => Math.round(v / GRID) * GRID;

const WIDE = /[mwMW@—]/g;
const THIN = /[iljtfrI1.,:'|()\s-]/g;
export const nameWidth = (s: string) => (s.length * 0.57 + (s.match(WIDE)?.length ?? 0) * 0.28 - (s.match(THIN)?.length ?? 0) * 0.24) * NAME.size;
export const monoWidth = (s: string) => s.length * 0.61 * ROLE.size;

/** Two lines of about the same length when one would be too wide. */
export function breakName(name: string): string[] {
  const words = name.split(" ");
  if (nameWidth(name) <= 136 || words.length < 2) return [name];
  let best = [name];
  let width = Infinity;
  for (let i = 1; i < words.length; i++) {
    const two = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    const w = Math.max(...two.map(nameWidth));
    if (w < width) [best, width] = [two, w];
  }
  return best;
}

/** An item with its size and, inside it, where its things ended up. */
interface Sized {
  item: ArchItem;
  w: number;
  h: number;
  at: Map<string, { x: number; y: number }>;
  nodes: PlacedNode[];
  groups: PlacedGroup[];
}

type Dir = "right" | "down";

function sizeNode(node: ArchNode): Sized {
  const lines = breakName(node.name);
  const textW = Math.max(...lines.map(nameWidth), node.role ? monoWidth(node.role) : 0);
  const w = up(Math.max(TILE + 16, textW + 8), 2 * GRID);
  const h = up(TILE + 6 + lines.length * NAME.line + (node.role ? ROLE.line : 0), GRID);
  const c = { x: w / 2, y: TILE / 2 };
  return { item: node, w, h, at: new Map([[node.id, c]]), nodes: [{ node, lines, textW, x: 0, y: 0, w, h, cx: c.x, cy: c.y }], groups: [] };
}

interface Link {
  a: number;
  b: number;
  /** Where on each item the arrow ends, across the direction of flow. */
  aOff: number;
  bOff: number;
  weight: number;
  label: number;
}

/** Column (or row) of each item: after everything that points at it. */
function ranksOf(n: number, links: Link[]): number[] {
  const out: number[][] = Array.from({ length: n }, () => []);
  for (const l of links) out[l.a].push(l.b);
  // Arrows that would close a circle are read backwards.
  const state = new Array<number>(n).fill(0);
  const forward: [number, number][] = [];
  const visit = (v: number) => {
    state[v] = 1;
    for (const w of out[v]) {
      if (state[w] === 1) forward.push([w, v]);
      else {
        forward.push([v, w]);
        if (!state[w]) visit(w);
      }
    }
    state[v] = 2;
  };
  const into = new Set(links.map((l) => l.b));
  for (let v = 0; v < n; v++) if (!state[v] && !into.has(v)) visit(v);
  for (let v = 0; v < n; v++) if (!state[v]) visit(v);
  const rank = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i++) for (const [a, b] of forward) if (a !== b) rank[b] = Math.max(rank[b], rank[a] + 1);
  // What nothing points at stands right before what it points at.
  const hasIn = new Set(forward.map(([, b]) => b));
  for (let v = 0; v < n; v++) {
    const next = forward.filter(([a]) => a === v).map(([, b]) => rank[b]);
    if (!hasIn.has(v) && next.length) rank[v] = Math.min(...next) - 1;
  }
  return rank;
}

/** Positions closest to `want` that keep the order and the distances (`sep[i]` between i-1 and i). */
function spread(want: number[], weight: number[], sep: number[]): number[] {
  const shift: number[] = [];
  want.forEach((_, i) => shift.push((shift[i - 1] ?? 0) + (i ? sep[i] : 0)));
  const blocks: { pts: { v: number; w: number }[]; v: number; n: number }[] = [];
  const middle = (pts: { v: number; w: number }[]) => {
    const s = [...pts].sort((a, b) => a.v - b.v);
    const half = s.reduce((t, p) => t + p.w, 0) / 2;
    let t = 0;
    for (const p of s) if ((t += p.w) >= half) return p.v;
    return s[0].v;
  };
  want.forEach((v, i) => {
    const p = { v: v - shift[i], w: weight[i] };
    blocks.push({ pts: [p], v: p.v, n: 1 });
    while (blocks.length > 1 && blocks[blocks.length - 2].v > blocks[blocks.length - 1].v) {
      const b = blocks.pop()!;
      const a = blocks[blocks.length - 1];
      a.pts.push(...b.pts);
      a.n += b.n;
      a.v = middle(a.pts);
    }
  });
  return blocks.flatMap((b) => Array<number>(b.n).fill(b.v)).map((v, i) => snap(v + shift[i]));
}

/** Arrange the items of one box. Returns each item's position and the size of it all. */
function arrange(items: Sized[], links: Link[], dir: Dir) {
  const n = items.length;
  const along = (s: Sized) => (dir === "right" ? s.w : s.h);
  const across = (s: Sized) => (dir === "right" ? s.h : s.w);
  const linked = new Set(links.flatMap((l) => [l.a, l.b]));
  const rank = ranksOf(n, links);
  const loose = items.map((_, i) => i).filter((i) => !linked.has(i));
  if (loose.length === n) {
    // Nothing is joined: a block about as wide as it is high (wider when it reads to the right).
    const cols = dir === "right" ? Math.ceil(Math.sqrt(n * 1.4)) : Math.floor(Math.sqrt(n));
    loose.forEach((i, k) => (rank[i] = k % Math.max(1, cols)));
  } else {
    const ranks = Math.max(...rank) + 1;
    const size = Array<number>(ranks).fill(0);
    for (const i of linked) size[rank[i]] += across(items[i]) + 32;
    for (const i of loose) {
      const r = size.indexOf(Math.min(...size));
      rank[i] = r;
      size[r] += across(items[i]) + 32;
    }
  }
  const low = Math.min(...rank);
  const cols: number[][] = Array.from({ length: Math.max(...rank) - low + 1 }, () => []);
  rank.forEach((r, i) => cols[r - low].push(i));

  // Order within the columns: next to what they are joined to, so arrows cross as little as possible.
  const pos = Array<number>(n).fill(0);
  const index = () => cols.forEach((c) => c.forEach((i, k) => (pos[i] = k - (c.length - 1) / 2)));
  const crossings = () => {
    let x = 0;
    for (let i = 0; i < links.length; i++)
      for (let j = i + 1; j < links.length; j++) {
        const [p, q] = [links[i], links[j]];
        const [p1, p2, q1, q2] = [p.a, p.b, q.a, q.b];
        if (rank[p1] === rank[q1] && rank[p2] === rank[q2]) {
          const d1 = pos[p1] - pos[q1] || (p.aOff - q.aOff) / 1e4;
          const d2 = pos[p2] - pos[q2] || (p.bOff - q.bOff) / 1e4;
          if (d1 * d2 < 0) x++;
        }
      }
    return x;
  };
  index();
  let best = cols.map((c) => [...c]);
  let least = crossings();
  for (let sweep = 0; sweep < 8 && least > 0; sweep++) {
    const order = sweep % 2 ? [...cols.keys()].reverse() : [...cols.keys()];
    for (const c of order) {
      const key = new Map(
        cols[c].map((i) => {
          const near = links.flatMap((l) => (l.a === i ? [pos[l.b] + l.bOff / 1e4] : l.b === i ? [pos[l.a] + l.aOff / 1e4] : [])).sort((a, b) => a - b);
          return [i, near.length ? near.reduce((a, b) => a + b, 0) / near.length : pos[i]];
        }),
      );
      cols[c].sort((a, b) => key.get(a)! - key.get(b)! || a - b);
      cols[c].forEach((i, k) => (pos[i] = k - (cols[c].length - 1) / 2));
    }
    const x = crossings();
    if (x < least) [least, best] = [x, cols.map((c) => [...c])];
  }

  // Across the flow: line up with what they are joined to.
  const gap = (i: number, j: number) => (items[i].item.kind === "group" || items[j].item.kind === "group" ? 40 : 32);
  const cross = Array<number>(n).fill(0);
  const sepOf = (c: number[]) => c.map((i, k) => (k ? across(items[c[k - 1]]) + gap(c[k - 1], i) : 0));
  for (const c of best) {
    const sep = sepOf(c);
    const total = sep.reduce((a, b) => a + b, 0) + across(items[c[c.length - 1]]);
    let v = -total / 2;
    c.forEach((i, k) => (cross[i] = snap((v += sep[k]))));
  }
  for (let pass = 0; pass < 10; pass++) {
    const order = pass % 2 ? [...best.keys()].reverse() : [...best.keys()];
    for (const ci of order) {
      const c = best[ci];
      const want: number[] = [];
      const weight: number[] = [];
      for (const i of c) {
        const near = links
          .filter((l) => l.a === i || l.b === i)
          .map((l) => ({ v: l.a === i ? cross[l.b] + l.bOff - l.aOff : cross[l.a] + l.aOff - l.bOff, w: l.weight }))
          .sort((a, b) => a.v - b.v);
        const half = near.reduce((t, x) => t + x.w, 0) / 2;
        let t = 0;
        want.push(near.find((x) => (t += x.w) >= half)?.v ?? cross[i]);
        weight.push(near.reduce((s, x) => s + x.w, 0) || 0.1);
      }
      spread(want, weight, sepOf(c)).forEach((v, k) => (cross[c[k]] = v));
    }
  }
  const top = Math.min(...cross);

  // Along the flow: room for the labels between columns.
  const room = best.map((): number => (linked.size ? 64 : 32));
  if (dir === "right") for (const l of links) if (Math.abs(rank[l.a] - rank[l.b]) === 1) room[Math.max(rank[l.a], rank[l.b]) - low] = Math.max(room[Math.max(rank[l.a], rank[l.b]) - low], l.label + 32);
  const place: { x: number; y: number }[] = Array(n);
  let start = 0;
  best.forEach((c, k) => {
    if (k) start += up(room[k], GRID);
    const size = Math.max(...c.map((i) => along(items[i])));
    for (const i of c) {
      // Centred in the column; nodes keep their tiles on the grid.
      const a = start + snap((size - along(items[i])) / 2);
      place[i] = dir === "right" ? { x: a, y: cross[i] - top } : { x: cross[i] - top, y: dir === "down" ? start : a };
    }
    start += size;
  });
  return { place, w: Math.max(...items.map((s, i) => place[i].x + s.w)), h: Math.max(...items.map((s, i) => place[i].y + s.h)) };
}

function sizeGroup(group: ArchGroup, edges: ArchEdge[], dirs: Map<string, Dir>, depth: number): Sized {
  const items = group.children.map((c) => (c.kind === "node" ? sizeNode(c) : sizeGroup(c, edges, dirs, depth + 1)));
  const isRoot = depth < 0;
  const dir = dirs.get(group.id) ?? "right";
  const owner = new Map<string, number>();
  items.forEach((s, i) => s.at.forEach((_, id) => owner.set(id, i)));
  const links: Link[] = [];
  for (const e of edges) {
    const a = owner.get(e.from);
    const b = owner.get(e.to);
    if (a == null || b == null || a === b) continue;
    const off = (i: number, id: string) => items[i].at.get(id)![dir === "right" ? "y" : "x"];
    links.push({ a, b, aOff: off(a, e.from), bOff: off(b, e.to), weight: e.kind === "main" ? 6 : e.kind === "solid" ? 2 : 1, label: e.label ? monoWidth(e.label) : 0 });
  }
  const { place, w, h } = items.length ? arrange(items, links, dir) : { place: [], w: TILE, h: TILE };
  const headW = isRoot ? 0 : nameWidth(group.name) + 32;
  const box = isRoot ? { l: 0, t: 0, r: 0, b: 0 } : { l: PAD, t: HEAD, r: PAD, b: PAD };
  const inner = Math.max(w, up(headW, 2 * GRID));
  const dx = box.l + snap((inner - w) / 2);
  const out: Sized = { item: group, w: inner + box.l + box.r, h: h + box.t + box.b, at: new Map(), nodes: [], groups: [] };
  if (!isRoot) out.groups.push({ group, depth, headW, x: 0, y: 0, w: out.w, h: out.h });
  items.forEach((s, i) => {
    const o = { x: place[i].x + dx, y: place[i].y + box.t };
    s.at.forEach((p, id) => out.at.set(id, { x: p.x + o.x, y: p.y + o.y }));
    for (const m of s.nodes) out.nodes.push({ ...m, x: m.x + o.x, y: m.y + o.y, cx: m.cx + o.x, cy: m.cy + o.y });
    for (const g of s.groups) out.groups.push({ ...g, x: g.x + o.x, y: g.y + o.y });
  });
  out.at.set(group.id, { x: snap(out.w / 2), y: snap(out.h / 2) });
  return out;
}

/** The room a diagram has on a slide, in % of the slide's width, and the largest it is drawn. */
export const FRAME = { w: 87, h: 37, max: 0.125 };
export const scaleFor = (w: number, h: number, frameW = FRAME.w, frameH = FRAME.h) => Math.min(frameW / w, frameH / h, FRAME.max);

export interface Candidate extends Placed {
  /** How large it can be drawn, less a little for every box that doesn't follow the main direction. */
  score: number;
}

/** Moves what was moved by hand; the boxes around it grow or shrink with it. `under`: what arrows reach from above, so between it and the name of its box there must be room. */
export function shiftPlaced(placed: Placed, root: ArchGroup, under = new Set<string>()): Placed {
  const nodes = new Map(placed.nodes.map((n) => [n.node.id, { ...n }]));
  const groups = new Map(placed.groups.map((g) => [g.group.id, { ...g }]));
  /** True when something in it changed its place inside it. */
  const visit = (item: ArchItem, dx: number, dy: number): boolean => {
    const x = dx + (item.move?.[0] ?? 0) * GRID;
    const y = dy + (item.move?.[1] ?? 0) * GRID;
    if (item.kind === "node") {
      const n = nodes.get(item.id)!;
      Object.assign(n, { x: n.x + x, y: n.y + y, cx: n.cx + x, cy: n.cy + y });
      return false;
    }
    let changed = false;
    for (const c of item.children) changed = visit(c, x, y) || !!c.move || changed;
    const g = groups.get(item.id);
    if (!g) return changed;
    g.x += x;
    g.y += y;
    if (changed) Object.assign(g, around(item.children.map((c) => nodes.get(c.id) ?? groups.get(c.id)!), g.headW));
    return changed;
  };
  visit(root, 0, 0);
  const raise = (g: ArchGroup) => {
    for (const c of g.children) if (c.kind === "group") raise(c);
    const box = groups.get(g.id);
    if (!box) return;
    const y = Math.min(...g.children.map((c) => (nodes.get(c.id) ?? groups.get(c.id)!).y - HEAD - (under.has(c.id) ? 3 * GRID : 0)));
    if (y < box.y) Object.assign(box, { y, h: box.h + box.y - y });
  };
  if (under.size) raise(root);
  const all: Rect[] = [...nodes.values(), ...groups.values()];
  const x0 = Math.min(...all.map((r) => r.x));
  const y0 = Math.min(...all.map((r) => r.y));
  for (const n of nodes.values()) Object.assign(n, { x: n.x - x0, y: n.y - y0, cx: n.cx - x0, cy: n.cy - y0 });
  for (const g of groups.values()) Object.assign(g, { x: g.x - x0, y: g.y - y0 });
  return { w: Math.max(...all.map((r) => r.x + r.w)), h: Math.max(...all.map((r) => r.y + r.h)), nodes: [...nodes.values()], groups: [...groups.values()] };
}

/** The box around some things, with room for its name. */
function around(inside: Rect[], headW: number): Rect {
  const x = Math.min(...inside.map((r) => r.x)) - PAD;
  const y = Math.min(...inside.map((r) => r.y)) - HEAD;
  const w = Math.max(Math.max(...inside.map((r) => r.x + r.w)) + PAD - x, up(headW, 2 * GRID) + 2 * PAD);
  return { x, y, w, h: Math.max(...inside.map((r) => r.y + r.h)) + PAD - y };
}

/** Ways to lay the diagram out, best first: boxes can run down or to the right. */
export function layoutArch(arch: Arch): Candidate[] {
  const groups: ArchGroup[] = [];
  const collect = (g: ArchGroup) => g.children.forEach((c) => c.kind === "group" && (groups.push(c), collect(c)));
  collect(arch.root);
  const turnable = groups.filter((g) => g.children.length > 1).slice(0, 5);
  const roots: Dir[] = arch.direction ? [arch.direction] : ["right", "down"];
  const all: Candidate[] = [];
  for (const r of roots)
    for (let mask = 0; mask < 1 << turnable.length; mask++) {
      const dirs = new Map<string, Dir>([["", r]]);
      groups.forEach((g) => dirs.set(g.id, r));
      let turned = r === "down" && !arch.direction ? 1.5 : 0;
      turnable.forEach((g, i) => {
        if (!(mask & (1 << i))) return;
        dirs.set(g.id, r === "right" ? "down" : "right");
        turned++;
      });
      const s = sizeGroup(arch.root, arch.edges, dirs, -1);
      all.push({ w: s.w, h: s.h, nodes: s.nodes, groups: s.groups, score: scaleFor(s.w, s.h) * 0.92 ** turned });
    }
  return all.sort((a, b) => b.score - a.score);
}
