"use client";

import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { cardGrid, MAX_CARD_H } from "@/domain/deck/card-grid";
import { columnWidths, rowOptions } from "@/domain/deck/rows";
import { stepPlace } from "@/domain/source/arrange";
import { Icon } from "@/components/common/icon";
import { useBlockActions } from "@/hooks/use-block-actions";
import { useHistory } from "@/stores/history";
import { dragBlock } from "../arrange/drag-block";
import { findPlaces } from "./use-place";
import type { Target } from "./chosen";

const KNOB = "pointer-events-auto absolute touch-none rounded-full border-2 border-blue-500 bg-white shadow outline-none focus-visible:ring-2 focus-visible:ring-blue-300";

/** One drag, from press to release, as one step to undo. */
export function usePull(start: (e: PointerEvent) => ((dx: number, dy: number, shift: boolean) => void) | null, onEnd?: () => void) {
  const move = useRef<{ x: number; y: number; run: (dx: number, dy: number, shift: boolean) => void } | null>(null);
  const end = () => {
    if (!move.current) return;
    move.current = null;
    useHistory.getState().setGroup(null);
    onEnd?.();
  };
  return {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      e.preventDefault();
      e.stopPropagation();
      const run = start(e);
      if (!run) return;
      // Out of the Markdown, whose own undo doesn't know what is changed from here.
      if (document.activeElement instanceof HTMLTextAreaElement) document.activeElement.blur();
      e.currentTarget.setPointerCapture(e.pointerId);
      useHistory.getState().setGroup(`drag ${Date.now()}`);
      move.current = { x: e.clientX, y: e.clientY, run };
    },
    onPointerMove: (e: PointerEvent) => move.current?.run(e.clientX - move.current.x, e.clientY - move.current.y, e.shiftKey),
    onPointerUp: end,
    onPointerCancel: end,
    onLostPointerCapture: end,
  };
}

/** Pull the corner of a card to let it take up more columns or lines. */
export function CardHandle({ at }: { at: Target }) {
  const { setRow } = useBlockActions();
  const b = at.block!;
  const row = at.row!;
  const { w, h, cols } = { ...cardGrid(b.source ?? b).cards[row], cols: cardGrid(b).cols };
  const set = (nw: number, nh: number) => {
    const [x, y] = [Math.max(1, Math.min(Math.max(cols, 3), nw)), Math.max(1, Math.min(MAX_CARD_H, nh))];
    const now = rowOptions((b.source ?? b).rows![row]);
    if (x !== (+(now.w ?? 1) || 1) || y !== (+(now.h ?? 1) || 1)) setRow(b, row, { w: x > 1 ? String(x) : null, h: y > 1 ? String(y) : null });
  };
  // Always the newest, as the drag outlives a render.
  const latest = useRef(set);
  latest.current = set;
  const drag = usePull(() => {
    const el = findPlaces((b.source ?? b).line, undefined, row)?.row;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const [ux, uy] = [r.width / Math.min(w, cols), r.height / h];
    return (dx, dy) => latest.current(Math.round(w + dx / ux), Math.round(h + dy / uy));
  });
  return (
    <button
      type="button"
      aria-label="Size of the card"
      title="Pull to make this card wider or taller"
      {...drag}
      onKeyDown={(e: KeyboardEvent) => {
        const d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key];
        if (!d) return;
        e.preventDefault();
        e.stopPropagation();
        set(w + d[0], h + d[1]);
      }}
      className={`${KNOB} -right-2 -bottom-2 size-4 cursor-nwse-resize`}
    />
  );
}

/** Pull the side of an image to size it. */
export function ImageHandle({ at }: { at: Target }) {
  const { setImage } = useBlockActions();
  const b = at.block!;
  const drag = usePull(() => {
    const el = findPlaces(b.line, undefined, undefined)?.block;
    const img = el?.querySelector("[data-image]");
    if (!el || !img) return null;
    const [full, now] = [el.getBoundingClientRect().width, img.getBoundingClientRect().width];
    // Centred images grow on both sides.
    const both = Math.abs(img.getBoundingClientRect().left - el.getBoundingClientRect().left) > 4 ? 2 : 1;
    let last = 0;
    return (dx) => {
      const pct = Math.max(10, Math.min(100, Math.round(((now + dx * both) / full) * 20) * 5));
      if (pct !== last) setImage(b, "w", String((last = pct)));
    };
  });
  return <button type="button" aria-label="Width of the image" title="Pull to size the image" {...drag} className={`${KNOB} top-1/2 -right-2 h-8 w-3 -translate-y-1/2 cursor-ew-resize`} />;
}

/** Pull the line between two columns of a table. `edges`: where the columns end, in pixels. */
export function ColumnHandles({ at, edges }: { at: Target; edges: number[] }) {
  return edges.slice(0, -1).map((x, i) => <ColumnHandle key={i} at={at} col={i} x={x} />);
}

function ColumnHandle({ at, col, x }: { at: Target; col: number; x: number }) {
  const { setWidths } = useBlockActions();
  const b = at.block!;
  const widths = columnWidths(b.head ?? []);
  const share = (from: number[], by: number) => {
    const pair = from[col] + from[col + 1];
    const left = Math.max(0.3, Math.min(pair - 0.3, from[col] + by));
    const next = { [col]: Math.round(left * 10) / 10, [col + 1]: Math.round((pair - left) * 10) / 10 };
    if (next[col] !== widths[col] || next[col + 1] !== widths[col + 1]) setWidths(b, next);
  };
  const latest = useRef(share);
  latest.current = share;
  const drag = usePull(() => {
    const el = findPlaces((b.source ?? b).line, undefined, undefined)?.block;
    if (!el) return null;
    const unit = el.getBoundingClientRect().width / widths.reduce((a, w) => a + w, 0);
    return (dx) => latest.current(widths, dx / unit);
  });
  return (
    <button
      type="button"
      aria-label={`Width of column ${col + 1}`}
      title="Pull to change the width. Double-click: all equally wide"
      {...drag}
      onDoubleClick={() => setWidths(b, Object.fromEntries(widths.map((_, i) => [i, null])))}
      onKeyDown={(e) => {
        const d = e.key === "ArrowLeft" ? -0.1 : e.key === "ArrowRight" ? 0.1 : 0;
        if (!d) return;
        e.preventDefault();
        e.stopPropagation();
        share(widths, d);
      }}
      className="group pointer-events-auto absolute inset-y-0 z-10 -ml-1.5 flex w-3 cursor-col-resize touch-none justify-center outline-none"
      style={{ left: x }}
    >
      <span className="h-full w-0.5 rounded-full bg-transparent transition-colors group-hover:bg-blue-500 group-focus-visible:bg-blue-500 group-active:bg-blue-500" />
    </button>
  );
}

const STEP = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" } as const;

/** Hold of a block, to drag it to another place, or move it with the arrow keys. */
export function Grip({ at }: { at: Target }) {
  const { move } = useBlockActions();
  const b = at.block!;
  return (
    <button
      type="button"
      aria-label="Move this block"
      title="Drag to move this block (or use the arrow keys)"
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        e.currentTarget.focus({ preventScroll: true });
        dragBlock(e.nativeEvent, b, move);
      }}
      onKeyDown={(e) => {
        const dir = STEP[e.key as keyof typeof STEP];
        if (!dir) return;
        e.preventDefault();
        e.stopPropagation();
        const step = stepPlace(at.slide, b, dir);
        if (step) move(b, step.place, step.target);
      }}
      className="pointer-events-auto absolute top-1/2 -left-3 grid h-9 w-5 -translate-y-1/2 cursor-grab touch-none place-items-center rounded-md bg-blue-500 text-white shadow outline-none hover:bg-blue-400 focus-visible:ring-2 focus-visible:ring-blue-300 active:cursor-grabbing"
    >
      <Icon name="dots-six-vertical" className="text-base" />
    </button>
  );
}
