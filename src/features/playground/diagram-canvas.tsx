"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { Icon } from "@/components/common/icon";
import { loadLogos } from "@/components/slide/arch-logos";
import { diagramLook } from "@/components/editor/diagram-editor";
import { ArchView } from "@/components/slide/blocks/arch-block";
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ANCHORS, archDiagram, bendRoute, canBend, GRID, heldPiece, jointAt, parseArch, pieceAt, type Anchor, type Diagram, type Way } from "@/domain/arch";
import * as edit from "@/domain/arch/edit";
import { boxIcon, tileIcon } from "@/domain/arch/icon";
import type { Rect } from "@/domain/arch/layout";
import { contains, norm, type Arch, type ArchItem, type EdgeKind } from "@/domain/arch/parse";
import { cn } from "@/lib/utils";
import { HANDY, PartGrid, PartIcon, type Part } from "./part-picker";

export type Picked = { item: string } | { edge: number } | null;

type Point = { x: number; y: number };
type Side = "from" | "to";
type Drag =
  | { kind: "move"; id: string; by: Point; box: string }
  | { kind: "end"; edge: number; side: Side; at: Point; over: string | null; dot: Anchor | null }
  | { kind: "bend"; edge: number; points: Point[]; way: Way }
  | { kind: "link"; id: string; start: Anchor; at: Point; over: string | null; dot: Anchor | null }
  | { kind: "new"; part: Part | null; client: Point; box: string | null };

const em = (px: number) => `${px / 10}em`;
const inside = (r: Rect, p: Point) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
const rectOf = (d: Diagram, id: string): Rect | undefined => d.nodes.find((n) => n.node.id === id) ?? d.groups.find((g) => g.group.id === id);
const nameOf = (arch: Arch, id: string) => edit.itemOf(arch, id)?.name ?? "";
const GAP = 16;

/** The innermost box at a point; boxes come from the outside in. */
const boxAt = (d: Diagram, p: Point, not?: ArchItem) => {
  const own = not?.kind === "group" ? [not, ...edit.allItems(not)].map((i) => i.id) : [];
  return d.groups.filter((g) => inside(g, p) && !own.includes(g.group.id)).at(-1)?.group.id ?? "";
};

const placedOf = (d: Diagram, id: string) => d.nodes.find((n) => n.node.id === id) ?? d.groups.find((g) => g.group.id === id)!;
const dotAt = (d: Diagram, id: string, at: Anchor): Point => {
  const { px, py } = jointAt(placedOf(d, id), at);
  return { x: px, y: py };
};
/** What an end let go here would join, and at which of its dots. In the middle of a thing it finds its place by itself. */
function dropAt(d: Diagram, p: Point, allowed: (id: string) => boolean): { over: string | null; dot: Anchor | null } {
  const near = (id: string, reach: number): Anchor | null => {
    let best: Anchor | null = null;
    for (const at of ANCHORS) {
      const q = dotAt(d, id, at);
      const far = Math.hypot(q.x - p.x, q.y - p.y);
      if (far < reach) [best, reach] = [at, far];
    }
    return best;
  };
  const node = d.nodes.find((n) => inside(n, p))?.node.id;
  if (node && allowed(node)) return { over: node, dot: near(node, 22) };
  // The dots stand a little outside, also in front of a box.
  for (const id of [...d.nodes.map((n) => n.node.id), ...d.groups.map((g) => g.group.id)]) {
    const dot = allowed(id) ? near(id, 14) : null;
    if (dot) return { over: id, dot };
  }
  const box = node ? "" : boxAt(d, p);
  if (box && allowed(box)) return { over: box, dot: near(box, 22) };
  return { over: null, dot: null };
}
const SIDES = { right: "the right", left: "the left", top: "the top", bottom: "the bottom" } as const;
const SIDE_KEYS = Object.keys(SIDES) as (keyof typeof SIDES)[];
const pointsOf = (r: { points: [number, number][] }): Point[] => r.points.map(([x, y]) => ({ x, y }));
const isLevel = (a: Point, b: Point) => Math.abs(a.y - b.y) < 0.01;
const KEYS: Record<string, [number, number, keyof typeof SIDES]> = { ArrowLeft: [-1, 0, "left"], ArrowRight: [1, 0, "right"], ArrowUp: [0, -1, "top"], ArrowDown: [0, 1, "bottom"] };

/** The nearest place, in steps of the grid, where a thing covers nothing beside it. */
function freePlace(d: Diagram, arch: Arch, id: string, dx: number, dy: number): Point {
  const own = rectOf(d, id)!;
  const others = edit.boxOf(arch, id).children.filter((c) => c.id !== id).map((c) => rectOf(d, c.id)!);
  const free = (x: number, y: number) =>
    others.every((o) => own.x + x * GRID >= o.x + o.w + GAP || own.x + x * GRID + own.w + GAP <= o.x || own.y + y * GRID >= o.y + o.h + GAP || own.y + y * GRID + own.h + GAP <= o.y);
  let best: Point = { x: dx, y: dy };
  let far = Infinity;
  for (let x = -60; x <= 60; x++)
    for (let y = -60; y <= 60; y++) {
      const away = x * x + y * y;
      if (away < far && free(dx + x, dy + y)) [best, far] = [{ x: dx + x, y: dy + y }, away];
    }
  return best;
}

interface Props {
  code: string;
  onChange: (code: string) => void;
  /** The picture on dark. */
  dark: boolean;
  picked: Picked;
  onPick: (p: Picked) => void;
}

/** The picture of a diagram, to change by hand. Everything done here is a change to its text. */
export function DiagramCanvas({ code, onChange, dark, picked, onPick }: Props) {
  const lines = useMemo(() => code.split("\n"), [code]);
  const d = useMemo(() => archDiagram(lines), [lines]);
  const arch = useMemo(() => parseArch(lines), [lines]);
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [hover, setHover] = useState<string | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const layer = useRef<HTMLDivElement>(null);
  const pane = useRef<HTMLDivElement>(null);
  useEffect(() => void loadLogos(), []);

  const item = picked && "item" in picked ? edit.itemOf(arch, picked.item) : undefined;
  const edge = picked && "edge" in picked ? arch.edges[picked.edge] : undefined;

  /** Take over a new text and stay with the same thing in it. */
  const apply = (next: string | null, follow: ArchItem | string | undefined, why = "That can't be done here") => {
    if (next == null) return void toast.error(why);
    if (next !== code) onChange(next);
    if (!follow) return onPick(null);
    const now = parseArch(next.split("\n"));
    const ref = norm(typeof follow === "string" ? follow : (follow.alias ?? follow.name));
    const same = edit.allItems(now.root).find((i) => norm(i.alias ?? i.name) === ref && (typeof follow === "string" || i.kind === follow.kind));
    onPick(same ? { item: same.id } : null);
  };
  const applyEdge = (next: string | null, from: string, to: string, why?: string) => {
    if (next == null) return apply(null, undefined, why);
    onChange(next);
    const now = parseArch(next.split("\n"));
    const at = now.edges.findLastIndex((e) => nameOf(now, e.from) === from && nameOf(now, e.to) === to);
    onPick(at < 0 ? null : { edge: at });
  };
  const drop = (id: string, keepInside = false) => {
    setOpen(false);
    apply(edit.remove(code, id, keepInside), undefined);
  };
  const rename = (to: string) => {
    const next = edit.rename(code, item!.id, to);
    // Renaming keeps the order, so it is still the same id.
    apply(next, next == null ? undefined : edit.itemOf(parseArch(next.split("\n")), item!.id), "Something else has that name");
  };
  const dropEdge = (index: number) => {
    setOpen(false);
    apply(edit.removeEdge(code, index), undefined);
  };
  const add = (part: Part | null, box: string) => {
    const made = part ? edit.add(code, { name: part.name, icon: JSON.stringify(tileIcon({ name: part.name })) === JSON.stringify(part.picture) ? undefined : part.icon }, box) : edit.add(code, { name: "Box", group: true }, box);
    if (made) apply(made.code, made.ref);
    setAdding(false);
  };
  /** Where something added with a click goes: next to what is chosen. */
  const beside = item?.kind === "group" ? item.id : item ? edit.boxOf(arch, item.id).id : "";

  const place = (e: { clientX: number; clientY: number }): Point | null => {
    const r = layer.current?.getBoundingClientRect();
    return r ? { x: ((e.clientX - r.left) / r.width) * d.w, y: ((e.clientY - r.top) / r.height) * d.h } : null;
  };
  const overPane = (e: { clientX: number; clientY: number }) => {
    const r = pane.current!.getBoundingClientRect();
    return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  };

  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);
  /** Follow the pointer until it is let go. `click` is for when it never really moved. */
  const follow = (e: ReactPointerEvent, look: (e: PointerEvent) => Drag, click?: () => void) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    stop.current?.();
    const start = { x: e.clientX, y: e.clientY };
    let last: Drag | null = null;
    const move = (m: PointerEvent) => {
      if (m.pointerId !== e.pointerId || (!last && Math.hypot(m.clientX - start.x, m.clientY - start.y) < 5)) return;
      if (!last) setOpen(false);
      setDrag((last = look(m)));
    };
    const end = () => {
      stop.current?.();
      if (last) finish.current(last);
      else click?.();
    };
    const cancel = () => stop.current?.();
    const key = (k: globalThis.KeyboardEvent) => {
      if (k.key !== "Escape" || !last) return;
      k.stopPropagation();
      cancel();
    };
    stop.current = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", key, true);
      stop.current = null;
      setDrag(null);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", key, true);
  };

  const land = (last: Drag) => {
    if (last.kind === "new") return void (last.box != null && add(last.part, last.box));
    if (last.kind === "move") {
      const it = edit.itemOf(arch, last.id);
      if (!it) return;
      if (last.box !== edit.boxOf(arch, it.id).id) return apply(edit.moveInto(code, it.id, last.box), it);
      const to = freePlace(d, arch, it.id, Math.round(last.by.x / GRID), Math.round(last.by.y / GRID));
      return apply(edit.nudge(code, it.id, to.x, to.y), it);
    }
    if (last.kind === "bend") {
      const now = arch.edges[last.edge];
      return now && applyEdge(edit.setWay(code, last.edge, last.way), nameOf(arch, now.from), nameOf(arch, now.to));
    }
    if (!last.over) return;
    if (last.kind === "link") {
      // Only what differs from where it would go by itself is written down.
      const plain = edit.connect(code, last.id, last.over, { to: last.dot ?? undefined });
      const route = plain == null ? undefined : archDiagram(plain.split("\n")).routes.at(-1);
      const from = plain == null ? undefined : dotAt(archDiagram(plain.split("\n")), last.id, last.start);
      const same = route && from && route.points[0][0] === from.x && route.points[0][1] === from.y;
      return applyEdge(same ? plain : edit.connect(code, last.id, last.over, { from: last.start, to: last.dot ?? undefined }), nameOf(arch, last.id), nameOf(arch, last.over));
    }
    const now = arch.edges[last.edge];
    if (!now || (now[last.side] === last.over && (now[last.side === "from" ? "fromAt" : "toAt"] ?? null) === last.dot)) return;
    const ends = { from: now.from, to: now.to, [last.side]: last.over };
    // Along the same side the rest of the line can stay.
    const own = now[last.side === "from" ? "fromAt" : "toAt"];
    const same = now[last.side] === last.over && last.dot && own?.split("-")[0] === last.dot.split("-")[0];
    applyEdge(edit.reattach(code, last.edge, last.side, last.over, last.dot ?? undefined, same ? now.path : undefined), nameOf(arch, ends.from), nameOf(arch, ends.to));
  };
  /** Put the end of an arrow on a place. */
  const pin = (index: number, side: Side, at: Anchor) => {
    const now = arch.edges[index];
    applyEdge(edit.reattach(code, index, side, now[side], at), nameOf(arch, now.from), nameOf(arch, now.to));
  };
  // The text can change between the start and the end of a drag: a name that was being typed is saved first.
  const finish = useRef(land);
  useEffect(() => void (finish.current = land));

  const startMove = (e: ReactPointerEvent, it: ArchItem) => {
    const from = place(e)!;
    onPick({ item: it.id });
    follow(
      e,
      (m) => {
        const p = place(m)!;
        return { kind: "move", id: it.id, by: { x: p.x - from.x, y: p.y - from.y }, box: boxAt(d, p, it) };
      },
      () => setOpen(true),
    );
  };
  const startEnd = (e: ReactPointerEvent, index: number, side: Side) => {
    const fixed = arch.edges[index][side === "from" ? "to" : "from"];
    follow(
      e,
      (m) => {
        const at = place(m)!;
        return { kind: "end", edge: index, side, at, ...dropAt(d, at, (id) => id === arch.edges[index][side] || edit.joinable(arch, id, fixed)) };
      },
    );
  };
  /** One piece of an arrow, moved sideways. */
  const startBend = (e: ReactPointerEvent, index: number, held?: number) => {
    const r = d.routes.find((x) => x.edge === index)!;
    const from = place(e)!;
    const piece = held ?? pieceAt(pointsOf(r), from);
    let last: Drag = { kind: "bend", edge: index, points: pointsOf(r), way: {} as Way };
    follow(
      e,
      (m) => {
        const p = place(m)!;
        const next = bendRoute(d, r, arch.edges[index], piece, { x: p.x - from.x, y: p.y - from.y });
        if (next) last = { kind: "bend", edge: index, ...next };
        return last;
      },
      () => {
        onPick({ edge: index });
        setOpen(true);
      },
    );
  };
  /** The arrow keys, on the grip of a piece. */
  const bendKeys = (e: KeyboardEvent, index: number, piece: number) => {
    const by = KEYS[e.key];
    const r = d.routes.find((x) => x.edge === index);
    if (!by || !r) return;
    e.preventDefault();
    // A piece at an end first has to get clear of its own line.
    const far = GRID * (piece === 0 || piece === r.points.length - 2 ? 2 : 1);
    const next = bendRoute(d, r, arch.edges[index], piece, { x: by[0] * far, y: by[1] * far });
    if (next) applyEdge(edit.setWay(code, index, next.way), nameOf(arch, r.from), nameOf(arch, r.to));
  };
  /** The arrow keys, on an end: that side, and once more for the next place on it. */
  const endKeys = (e: KeyboardEvent, index: number, side: Side) => {
    const to = KEYS[e.key]?.[2];
    if (!to) return;
    e.preventDefault();
    const now = arch.edges[index][side === "from" ? "fromAt" : "toAt"];
    const all = ANCHORS.filter((x) => x.split("-")[0] === to);
    pin(index, side, all[(all.indexOf(now!) + 1) % all.length]);
  };
  const startLink = (e: ReactPointerEvent, id: string, start: Anchor) => {
    // On something the chosen arrow joins, a click puts that arrow on this side.
    const chosen = picked && "edge" in picked ? picked.edge : -1;
    const joined = arch.edges[chosen];
    const side: Side | null = joined?.from === id ? "from" : joined?.to === id ? "to" : null;
    onPick({ item: id });
    follow(
      e,
      (m) => {
        const at = place(m)!;
        return { kind: "link", id, start, at, ...dropAt(d, at, (over) => edit.joinable(arch, id, over)) };
      },
      () => (side ? pin(chosen, side, start) : toast("Drag it onto what the arrow should point at")),
    );
  };
  const startNew = (e: ReactPointerEvent, part: Part | null) =>
    follow(
      e,
      (m) => {
        const p = place(m);
        return { kind: "new", part, client: { x: m.clientX, y: m.clientY }, box: overPane(m) ? (p ? boxAt(d, p) : "") : null };
      },
      () => add(part, beside),
    );

  // What is dragged is moved in the picture itself; its arrows step back until it is let go.
  useLayoutEffect(() => {
    if (!layer.current || !drag || drag.kind === "new" || drag.kind === "link") return;
    const root = layer.current.parentElement!.querySelector<HTMLElement>('[role="img"]')!;
    const touched: (HTMLElement | SVGElement)[] = [];
    const fade = (i: number) => root.querySelectorAll<HTMLElement>(`[data-arch-edge="${i}"]`).forEach((el) => (touched.push(el), (el.style.opacity = "0.15")));
    if (drag.kind === "end" || drag.kind === "bend") fade(drag.edge);
    else {
      const it = edit.itemOf(arch, drag.id);
      if (!it) return;
      const all = [it, ...(it.kind === "group" ? edit.allItems(it) : [])];
      for (const x of all) {
        const el = root.querySelector<HTMLElement>(`[data-arch="${x.id}"]`);
        if (!el) continue;
        touched.push(el);
        el.style.transform = `translate(${em(drag.by.x)}, ${em(drag.by.y)})`;
        el.style.zIndex = "1";
      }
      arch.edges.forEach((e, i) => all.some((x) => x.id === e.from || x.id === e.to) && fade(i));
    }
    return () => touched.forEach((el) => ((el.style.opacity = ""), (el.style.transform = ""), (el.style.zIndex = "")));
  }, [drag, arch]);

  /** First the panel goes, then the choice. */
  const escape = (e: KeyboardEvent) => !e.defaultPrevented && onPick(null);

  const keys = (e: KeyboardEvent, it: ArchItem) => {
    const step = e.shiftKey ? 4 : 1;
    const by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (by) apply(edit.nudge(code, it.id, by[0], by[1]), it);
    else if (e.key === "Delete" || e.key === "Backspace") drop(it.id);
    else if (e.key === "Enter" || e.key === " ") {
      onPick({ item: it.id });
      setOpen(true);
    } else if (e.key === "Escape") escape(e);
    else return;
    e.preventDefault();
  };

  const shift = (id: string): Point => {
    if (drag?.kind !== "move") return { x: 0, y: 0 };
    const it = edit.itemOf(arch, drag.id);
    const me = edit.itemOf(arch, id);
    return it && me && (it === me || contains(it, me)) ? drag.by : { x: 0, y: 0 };
  };
  const spot = (r: Rect, by: Point = { x: 0, y: 0 }) => ({ position: "absolute" as const, left: em(r.x + by.x), top: em(r.y + by.y), width: em(r.w), height: em(r.h) });
  const middle = (id: string): Point => {
    const n = d.nodes.find((x) => x.node.id === id);
    const r = rectOf(d, id)!;
    const by = shift(id);
    return n ? { x: n.cx + by.x, y: n.cy + by.y } : { x: r.x + r.w / 2 + by.x, y: r.y + r.h / 2 + by.y };
  };
  const landing = (g: { over: string | null; dot: Anchor | null; at: Point }): Point => (g.over ? (g.dot ? dotAt(d, g.over, g.dot) : middle(g.over)) : g.at);
  /** Straight lines for the arrows that are on the move. */
  const loose: [Point, Point][] = !drag
    ? []
    : drag.kind === "link"
      ? [[dotAt(d, drag.id, drag.start), landing(drag)]]
      : drag.kind === "end"
        ? [[middle(arch.edges[drag.edge][drag.side === "from" ? "to" : "from"]), landing(drag)]]
        : drag.kind === "move"
          ? arch.edges.filter((e) => shift(e.from) !== shift(e.to) && (shift(e.from) === drag.by || shift(e.to) === drag.by)).map((e) => [middle(e.from), middle(e.to)])
          : [];
  const goal = drag?.kind === "move" ? (drag.box && drag.box !== edit.boxOf(arch, drag.id).id ? drag.box : null) : drag?.kind === "new" ? drag.box : drag && drag.kind !== "bend" ? drag.over : null;
  const leaving = drag?.kind === "move" && drag.box !== edit.boxOf(arch, drag.id).id ? (drag.box ? `Into ${nameOf(arch, drag.box)}` : "Out of the box") : null;
  const grip = (item && !drag ? item.id : null) ?? hover;
  const gripId = !drag && grip && rectOf(d, grip) ? grip : undefined;
  const route = edge && picked && "edge" in picked ? d.routes.find((r) => r.edge === picked.edge) : undefined;
  /** Where on a thing the dragged end would join it. */
  const spotOn = (drag?.kind === "end" || drag?.kind === "link") && drag.over && drag.dot ? dotAt(d, drag.over, drag.dot) : null;
  /** The grips on the pieces of the chosen line, beside any text. */
  const line = route && !drag ? pointsOf(route) : [];
  const pieces = !canBend(line) ? [] : line.slice(1).flatMap((b, i) => {
    const a = line[i];
    const level = isLevel(a, b);
    if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) < 40) return [];
    const on = (t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    const clear = (p: Point) => d.routes.every(({ label: r }) => !r || p.x < r.x - 14 || p.x > r.x + r.w + 14 || p.y < r.y - 6 || p.y > r.y + r.h + 6);
    return [{ i, level, ...([0.5, 0.35, 0.65, 0.2, 0.8].map(on).find(clear) ?? on(0.5)) }];
  });
  const anchor: Rect | undefined = item ? rectOf(d, item.id) : route ? { x: route.points[Math.floor((route.points.length - 1) / 2)][0], y: route.points[Math.floor((route.points.length - 1) / 2)][1], w: 1, h: 1 } : undefined;

  const overlay = (): ReactNode => (
    <div ref={layer} data-diagram-layer="" className="absolute inset-0 touch-pan-x touch-pan-y select-none">
      {d.groups.map(({ group, ...r }) => (
        <div
          key={group.id}
          role="button"
          tabIndex={0}
          aria-label={`${group.name}, a box`}
          aria-pressed={item?.id === group.id}
          title="Click to change it, drag to move it"
          onPointerDown={(e) => startMove(e, group)}
          onKeyDown={(e) => e.target === e.currentTarget && keys(e, group)}
          className={cn("cursor-grab outline-none focus-visible:ring-2 focus-visible:ring-blue-500", (item?.id === group.id || goal === group.id) && "ring-2 ring-blue-500", goal === group.id && "bg-blue-500/15")}
          style={{ ...spot(r, shift(group.id)), borderRadius: em(14) }}
        >
          {/* A finger scrolls over a box, and drags it by its name. */}
          <span className="absolute inset-x-0 top-0 touch-none" style={{ height: em(44) }} />
        </div>
      ))}
      <svg viewBox={`0 0 ${d.w} ${d.h}`} className="pointer-events-none absolute inset-0 size-full overflow-visible">
        {d.routes.map((r) => {
          const on = picked && "edge" in picked && picked.edge === r.edge;
          const path = `M${r.points.map((p) => p.join(" ")).join("L")}`;
          const title = `Arrow from ${nameOf(arch, r.from)} to ${nameOf(arch, r.to)}`;
          return (
            <g key={r.edge} className="group/line" onPointerDown={(e) => startBend(e, r.edge)}>
              {on && !drag && <path d={path} fill="none" stroke="#3b82f6" strokeOpacity={0.35} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />}
              <path
                d={path} fill="none" stroke="transparent" strokeWidth={18} role="button" tabIndex={0} aria-label={title} aria-pressed={!!on}
                strokeLinejoin="round" className={cn("cursor-pointer outline-none focus-visible:stroke-blue-500/40", !on && "group-hover/line:stroke-blue-500/20")}
                style={{ pointerEvents: "stroke" }}
                onKeyDown={(e) => {
                  if (e.key === "Delete" || e.key === "Backspace") dropEdge(r.edge);
                  else if (e.key === "Enter" || e.key === " ") {
                    onPick({ edge: r.edge });
                    setOpen(true);
                  } else if (e.key === "Escape") escape(e);
                  else return;
                  e.preventDefault();
                }}
              />
              {/* The pointer says which way a piece of the line can be dragged. */}
              {canBend(pointsOf(r)) &&
                r.points.slice(1).map(([x, y], k) => {
                  const held = heldPiece(pointsOf(r), k);
                  const [a, b] = pointsOf(r).slice(held, held + 2);
                  return <line key={k} aria-hidden x1={r.points[k][0]} y1={r.points[k][1]} x2={x} y2={y} stroke="transparent" strokeWidth={18} style={{ pointerEvents: "stroke" }} className={isLevel(a, b) ? "cursor-ns-resize" : "cursor-ew-resize"} />;
                })}
            </g>
          );
        })}
      </svg>
      {d.nodes.map(({ node, ...r }) => (
        <button
          key={node.id}
          type="button"
          aria-label={`${node.name}, change it`}
          aria-pressed={item?.id === node.id}
          title="Click to change it, drag to move it"
          onPointerDown={(e) => startMove(e, node)}
          onKeyDown={(e) => keys(e, node)}
          onPointerEnter={() => setHover(node.id)}
          onPointerLeave={(e) => !(e.relatedTarget instanceof Element && e.relatedTarget.closest("[data-link]")) && setHover(null)}
          className={cn("cursor-grab touch-none outline-none focus-visible:ring-2 focus-visible:ring-blue-500 active:cursor-grabbing", !drag && "hover:bg-blue-500/10", item?.id === node.id && "ring-2 ring-blue-500", goal === node.id && "bg-blue-500/20 ring-2 ring-blue-500")}
          style={{ ...spot({ x: r.x - 6, y: r.y - 6, w: r.w + 12, h: r.h + 12 }, shift(node.id)), borderRadius: em(14) }}
        />
      ))}
      {gripId &&
        SIDE_KEYS.map((at) => {
          const p = dotAt(d, gripId, at);
          return (
            <button
              key={at}
              type="button"
              data-link={at}
              tabIndex={at === "right" ? 0 : -1}
              aria-label={at === "right" ? `Draw an arrow from ${nameOf(arch, gripId)}` : `Start at ${SIDES[at]} of ${nameOf(arch, gripId)}`}
              title={route && edge && (edge.from === gripId || edge.to === gripId) ? "Click to put the chosen arrow here, or drag to draw a new one" : "Drag onto something to draw an arrow"}
              onPointerDown={(e) => startLink(e, gripId, at)}
              onPointerLeave={(e) => !(e.relatedTarget instanceof Element && e.relatedTarget.closest("[data-link]")) && setHover(null)}
              className={cn("absolute z-10 size-3.5 -translate-x-1/2 -translate-y-1/2 cursor-crosshair touch-none rounded-full border-[3px] border-white bg-blue-600 shadow-md ring-1 ring-blue-600 outline-none transition-transform after:absolute hover:scale-140 focus-visible:scale-140 motion-reduce:transition-none", route ? "after:-inset-0.5" : "after:-inset-2.5")}
              style={{ left: em(p.x), top: em(p.y) }}
            />
          );
        })}
      {route &&
        !drag &&
        (["from", "to"] as const).map((side) => {
          const p = side === "from" ? route.points[0] : route.points[route.points.length - 1];
          return (
            <button
              key={side}
              type="button"
              data-end={side}
              aria-label={side === "from" ? `Where it leaves ${nameOf(arch, route.from)}` : `Where it reaches ${nameOf(arch, route.to)}`}
              onKeyDown={(e) => endKeys(e, route.edge, side)}
              title="Drag along the edge, or onto something else"
              onPointerDown={(e) => startEnd(e, route.edge, side)}
              className="absolute z-20 size-4 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none rounded-full border-[3px] border-blue-500 bg-white shadow outline-none focus-visible:ring-2 focus-visible:ring-blue-300 after:absolute after:-inset-0.5 pointer-coarse:after:-inset-2.5"
              style={{ left: em(p[0]), top: em(p[1]) }}
            />
          );
        })}
      {pieces.map(({ i, level, x, y }) => (
        <button
          key={i}
          type="button"
          data-piece={i}
          aria-label={level ? "Move the line up or down" : "Move the line left or right"}
          title={level ? "Drag to move the line up or down" : "Drag to move the line left or right"}
          onPointerDown={(e) => startBend(e, route!.edge, i)}
          onKeyDown={(e) => bendKeys(e, route!.edge, i)}
          className={cn("absolute z-10 -translate-x-1/2 -translate-y-1/2 touch-none rounded-full bg-blue-500 ring-2 ring-white outline-none transition-transform after:absolute after:-inset-2 hover:scale-120 focus-visible:scale-120 motion-reduce:transition-none", level ? "h-1.5 w-5 cursor-ns-resize" : "h-5 w-1.5 cursor-ew-resize")}
          style={{ left: em(x), top: em(y) }}
        />
      ))}
      {spotOn && <span data-spot="" className="pointer-events-none absolute z-10 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-600 ring-2 ring-white" style={{ left: em(spotOn.x), top: em(spotOn.y) }} />}
      {drag?.kind === "bend" && (
        <svg viewBox={`0 0 ${d.w} ${d.h}`} className="pointer-events-none absolute inset-0 size-full overflow-visible">
          <path d={`M${drag.points.map((p) => `${p.x} ${p.y}`).join("L")}`} fill="none" stroke="#3b82f6" strokeWidth={2.4} strokeLinejoin="round" strokeDasharray={arch.edges[drag.edge]?.kind === "dashed" ? "7 5" : undefined} />
        </svg>
      )}
      {loose.length > 0 && (
        <svg viewBox={`0 0 ${d.w} ${d.h}`} className="pointer-events-none absolute inset-0 size-full overflow-visible">
          {loose.map(([a, b], i) => (
            <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#3b82f6" strokeWidth={2} strokeDasharray="6 5" />
          ))}
        </svg>
      )}
      {leaving && drag?.kind === "move" && (
        <span className="pointer-events-none absolute -translate-x-1/2 -translate-y-full" style={{ left: em(middle(drag.id).x), top: em(rectOf(d, drag.id)!.y + drag.by.y - 8) }}>
          <span className="rounded-full bg-blue-600 px-2.5 py-1 text-xs whitespace-nowrap text-white shadow">{leaving}</span>
        </span>
      )}
      {anchor && (
        <PopoverAnchor asChild>
          <span className="pointer-events-none" style={spot(anchor)} />
        </PopoverAnchor>
      )}
    </div>
  );

  return (
    <Popover open={open && !!anchor && !drag} onOpenChange={setOpen}>
      <div role="group" aria-label="Add to the picture" className={cn("flex shrink-0 items-center gap-1.5 overflow-x-auto px-3 py-2", dark ? "border-b border-border" : "border-b border-black/10 text-zinc-900")}>
        <Popover open={adding} onOpenChange={setAdding}>
          <PopoverTrigger asChild>
            <button type="button" className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-[13px] font-medium text-white hover:bg-blue-500">
              <Icon name="plus" /> Add
            </button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-[min(340px,calc(100vw-24px))] p-3">
            <PartGrid label="Add" onPick={(p) => add(p, beside)} />
          </PopoverContent>
        </Popover>
        <button type="button" title="Click, or drag it into the picture" onPointerDown={(e) => startNew(e, null)} onClick={(e) => e.detail === 0 && add(null, beside)} className={cn("flex h-9 shrink-0 cursor-grab touch-none items-center gap-1.5 rounded-lg border border-dashed px-2.5 text-[13px]", dark ? "border-input hover:bg-accent" : "border-black/25 hover:bg-black/5")}>
          <Icon name="bounding-box" /> Box
        </button>
        {HANDY.map((p) => (
          <button key={p.name} type="button" aria-label={`Add ${p.name}`} title={`${p.name}: click, or drag it into the picture`} onPointerDown={(e) => startNew(e, p)} onClick={(e) => e.detail === 0 && add(p, beside)} className="grid size-9 shrink-0 cursor-grab touch-none place-items-center rounded-lg bg-white ring-1 ring-black/10 transition-transform hover:-translate-y-0.5 motion-reduce:transition-none">
            <PartIcon picture={p.picture} size={20} />
          </button>
        ))}
        {edit.isMoved(code) && (
          <button type="button" title="Put everything back where it goes by itself" onClick={() => apply(edit.tidy(code), item)} className={cn("ml-auto flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[13px]", dark ? "hover:bg-accent" : "hover:bg-black/5")}>
            <Icon name="magic-wand" /> Tidy up
          </button>
        )}
      </div>
      <div
        ref={pane}
        // What is being typed in the panel is saved before something else is taken.
        onPointerDownCapture={() => document.activeElement instanceof HTMLInputElement && document.activeElement.closest("[data-slot=popover-content]") && document.activeElement.blur()}
        className={cn("min-h-0 flex-1 overflow-auto p-6 transition-colors", drag?.kind === "new" && drag.box === "" && "bg-blue-500/10")} onPointerDown={(e) => !(e.target as Element).closest("[data-diagram-layer] [role=button], [data-diagram-layer] button, [data-end]") && onPick(null)}>
        <div className="grid min-h-full place-items-center">
          {code.trim() ? (
            <ArchView code={code} look={diagramLook(dark)} size={() => "11px"} noteSize="12px" overlay={overlay} />
          ) : (
            <p className="max-w-72 text-center text-sm text-muted-foreground">Drag something in from above, or write an arrow like User -&gt; API.</p>
          )}
        </div>
      </div>
      {open && !drag && (
        <PopoverContent
          key={item?.id ?? (picked && "edge" in picked ? `edge-${picked.edge}` : "")}
          side={item ? "right" : "bottom"}
          align={item ? "start" : "center"}
          sideOffset={item ? 28 : 14}
          collisionPadding={12}
          className="max-h-(--radix-popover-content-available-height) w-[min(320px,calc(100vw-24px))] overflow-y-auto p-3"
          // The thing itself keeps the focus, so Delete and the arrow keys work at once.
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => e.preventDefault()}
          // The picture itself decides what a press on it does.
          onInteractOutside={(e) => e.target instanceof Element && pane.current?.contains(e.target) && e.preventDefault()}
          aria-label={item ? `Change ${item.name}` : "Change the arrow"}
        >
          {item && <ItemPanel item={item} boxed={edit.boxOf(arch, item.id).id !== ""} onIcon={(icon) => apply(edit.setIcon(code, item.id, icon), item)} onName={rename} onRole={(role) => apply(edit.setRole(code, item.id, role), item)} onOut={() => apply(edit.moveInto(code, item.id, ""), item)} onRemove={(keep) => drop(item.id, keep)} />}
          {edge && picked && "edge" in picked && (
            <EdgePanel
              kind={edge.kind}
              both={!!edge.both}
              label={edge.label ?? ""}
              onLook={(look) => applyEdge(edit.setEdge(code, picked.edge, look), nameOf(arch, edge.from), nameOf(arch, edge.to))}
              led={!!(edge.fromAt || edge.toAt)}
              onStraighten={() => applyEdge(edit.setWay(code, picked.edge, null), nameOf(arch, edge.from), nameOf(arch, edge.to))}
              onReverse={() => applyEdge(edit.reverseEdge(code, picked.edge), nameOf(arch, edge.to), nameOf(arch, edge.from))}
              onRemove={() => dropEdge(picked.edge)}
            />
          )}
        </PopoverContent>
      )}
      {drag?.kind === "new" &&
        createPortal(
          <span className="pointer-events-none fixed z-50 grid size-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-xl bg-white shadow-xl ring-1 ring-black/10" style={{ left: drag.client.x, top: drag.client.y }}>
            {drag.part ? <PartIcon picture={drag.part.picture} size={28} /> : <Icon name="bounding-box" className="text-2xl text-zinc-700" />}
          </span>,
          document.body,
        )}
    </Popover>
  );
}

/** A text that is saved when it is left, or with Enter. */
function Field({ label, value, onSave, placeholder }: { label: string; value: string; onSave: (v: string) => void; placeholder?: string }) {
  const [text, setText] = useState(value);
  const save = () => text.trim() !== value && onSave(text);
  return (
    <label className="flex items-center gap-2 text-xs text-muted-foreground">
      <span className="w-16 shrink-0">{label}</span>
      <input
        value={text}
        maxLength={60}
        placeholder={placeholder}
        onChange={(e) => setText(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && save()}
        className="h-8 min-w-0 flex-1 rounded-md border border-border bg-background px-2 text-[13px] text-foreground outline-none focus:border-ring"
      />
    </label>
  );
}

const act = "flex h-8 items-center gap-1.5 rounded-md px-2 text-xs text-muted-foreground hover:bg-accent hover:text-foreground";

function ItemPanel({ item, boxed, onIcon, onName, onRole, onOut, onRemove }: { item: ArchItem; boxed: boolean; onIcon: (icon: string | undefined) => void; onName: (v: string) => void; onRole: (v: string) => void; onOut: () => void; onRemove: (keepInside?: boolean) => void }) {
  const now = item.kind === "group" ? boxIcon(item) : tileIcon(item);
  return (
    <>
      <Field key={`name ${item.name}`} label="Name" value={item.name} onSave={onName} />
      {item.kind === "node" && <Field key={`role ${item.role}`} label="Small text" value={item.role ?? ""} placeholder="like: cache" onSave={onRole} />}
      <PartGrid label="Use" once value={now ? ("logo" in now ? now.logo : `ph-${now.icon}`) : undefined} onPick={(p) => onIcon(p.icon)} />
      <div className="flex flex-wrap items-center gap-1 border-t border-border pt-2">
        {item.icon && <button type="button" className={act} title="Pick the icon from the name" onClick={() => onIcon(undefined)}><Icon name="magic-wand" /> Automatic icon</button>}
        {boxed && <button type="button" className={act} onClick={onOut}><Icon name="sign-out" /> Out of the box</button>}
        {item.kind === "group" && <button type="button" className={act} onClick={() => onRemove(true)}><Icon name="selection-slash" /> Remove only the box</button>}
        <button type="button" className={cn(act, "hover:text-red-400")} onClick={() => onRemove()}><Icon name="trash" /> {item.kind === "group" ? "Delete all of it" : "Delete"}</button>
      </div>
    </>
  );
}

const KINDS: [EdgeKind, string, string][] = [["solid", "Normal", ""], ["main", "Main path", ""], ["dashed", "Dashed", "7 5"]];

function EdgePanel({ kind, both, label, led, onLook, onStraighten, onReverse, onRemove }: { /** Its line or its ends were put somewhere by hand. */ led: boolean; onStraighten: () => void; kind: EdgeKind; both: boolean; label: string; onLook: (look: { kind?: EdgeKind; both?: boolean; label?: string }) => void; onReverse: () => void; onRemove: () => void }) {
  return (
    <>
      <div role="group" aria-label="Kind of arrow" className="grid grid-cols-3 gap-1.5">
        {KINDS.map(([k, name, dash]) => (
          <button key={k} type="button" aria-pressed={k === kind} onClick={() => onLook({ kind: k })} className={cn("flex flex-col items-center gap-1.5 rounded-md border py-2 text-xs", k === kind ? "border-blue-500 bg-blue-500/15" : "border-border text-muted-foreground hover:text-foreground")}>
            <svg width="56" height="8" aria-hidden className={k === "main" ? "text-blue-400" : ""}><path d="M2 4H47" stroke="currentColor" strokeWidth={k === "main" ? 2.6 : 1.8} strokeDasharray={dash} /><path d="M46 0 54 4 46 8z" fill="currentColor" /></svg>
            {name}
          </button>
        ))}
      </div>
      <Field key={label} label="Label" value={label} placeholder="like: HTTPS" onSave={(v) => onLook({ label: v })} />
      <div className="flex flex-wrap items-center gap-1 border-t border-border pt-2">
        <button type="button" aria-pressed={both} className={cn(act, both && "bg-accent text-foreground")} onClick={() => onLook({ both: !both })}><Icon name="arrows-left-right" /> Both ways</button>
        {led && <button type="button" className={act} title="Let it find its own way" onClick={onStraighten}><Icon name="magic-wand" /> Straighten</button>}
        <button type="button" className={act} onClick={onReverse}><Icon name="arrow-u-up-left" /> Turn around</button>
        <button type="button" className={cn(act, "hover:text-red-400")} onClick={onRemove}><Icon name="trash" /> Delete</button>
      </div>
      <p className="text-xs text-muted-foreground">Drag the line to move it. Drag a round end along the edge, or onto something else.</p>
    </>
  );
}
