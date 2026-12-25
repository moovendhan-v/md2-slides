"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import { calm, EASE, MOVE_MS } from "@/lib/motion";

/** A mouse drags after a few pixels; a finger holds first, so swiping still scrolls the row. */
const SLOP = 5;
const HOLD_MS = 280;
/** Close to an end of the row it scrolls along. */
const EDGE = 56;

interface Drag<T> {
  from: number;
  to: number;
  size: number;
  /** Let go: it lands, then the slide is moved in the text. */
  landing: boolean;
  version: T;
}

interface Config<T> {
  scroller: RefObject<HTMLElement | null>;
  /** The drag ends as soon as this changes: the row is then drawn in its new order. */
  version: T;
  /** False when nothing was moved. */
  onMove: (from: number, to: number) => boolean;
  /** Arranged from top to bottom instead of from left to right. */
  vertical?: boolean;
}

/** Drag the children marked `data-unit` of a row (or column) to arrange them. The others make room. */
export function useStripDrag<T>({ scroller, version, onMove, vertical = false }: Config<T>) {
  const [state, setState] = useState<Drag<T> | null>(null);
  const shiftBy = (px: number) => (vertical ? `translateY(${px}px)` : `translateX(${px}px)`);
  const pointOn = (e: { clientX: number; clientY: number }) => (vertical ? e.clientY : e.clientX);
  const SCROLL = vertical ? "scrollTop" : "scrollLeft";
  const drag = state && state.version === version ? state : null;
  const held = useRef<HTMLElement | null>(null);
  const stop = useRef<(() => void) | null>(null);
  /** The press became a drag, so the click that follows is not one. */
  const dragged = useRef(false);
  const landed = useRef(false);
  const latest = useRef({ version, onMove });
  useEffect(() => void (latest.current = { version, onMove }));
  useEffect(() => () => stop.current?.(), []);
  // There from the start: a browser that finds no such listener when the finger lands scrolls without asking.
  useEffect(() => {
    const row = scroller.current;
    const still = (e: TouchEvent) => held.current && e.cancelable && e.preventDefault();
    row?.addEventListener("touchmove", still, { passive: false });
    return () => row?.removeEventListener("touchmove", still);
  }, [scroller]);

  const over = !drag;
  useLayoutEffect(() => {
    if (!over || !held.current) return;
    held.current.style.transform = held.current.style.transition = "";
    held.current = null;
  }, [over]);

  const press = (e: ReactPointerEvent<HTMLElement>, from: number) => {
    const row = scroller.current;
    if (!row || e.button !== 0 || !e.isPrimary || stop.current || held.current) return;
    const el = e.currentTarget;
    const touch = e.pointerType !== "mouse";
    const start = { x: e.clientX, y: e.clientY, scroll: row[SCROLL] };
    const begun = pointOn(e);
    let x = begun;
    let to = from;
    let on = false;
    let frame = 0;
    let boxes: { left: number; width: number }[] = [];
    dragged.current = false;

    const place = () => {
      // Never past the ends: that would make the row longer, and scrolling along would not stop.
      const last = boxes[boxes.length - 1];
      const dx = Math.max(boxes[0].left - boxes[from].left, Math.min(last.left + last.width - boxes[from].left - boxes[from].width, x - begun + row[SCROLL] - start.scroll));
      el.style.transform = shiftBy(dx);
      const left = boxes[from].left + dx;
      const right = left + boxes[from].width;
      const mid = (b: { left: number; width: number }) => b.left + b.width / 2;
      const next = from + boxes.filter((b, i) => i > from && right > mid(b)).length - boxes.filter((b, i) => i < from && left < mid(b)).length;
      if (next !== to) {
        to = next;
        setState((s) => s && { ...s, to });
      }
    };
    const along = () => {
      const box = row.getBoundingClientRect();
      const speed = Math.min(0, x - (vertical ? box.top : box.left) - EDGE) || Math.max(0, x - (vertical ? box.bottom : box.right) + EDGE);
      if (speed) {
        row[SCROLL] += Math.max(-20, Math.min(20, speed / 3));
        place();
      }
      frame = requestAnimationFrame(along);
    };
    const begin = () => {
      on = dragged.current = true;
      held.current = el;
      boxes = [...row.querySelectorAll<HTMLElement>("[data-unit]")].map((b) => ({ left: vertical ? b.offsetTop : b.offsetLeft, width: vertical ? b.offsetHeight : b.offsetWidth }));
      el.style.transition = "none";
      setState({ from, to: from, size: boxes[from].width, landing: false, version: latest.current.version });
      place();
      frame = requestAnimationFrame(along);
    };
    const hold = touch ? setTimeout(begin, HOLD_MS) : undefined;

    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      x = pointOn(ev);
      if (on) return place();
      if (Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < SLOP) return;
      if (touch) end();
      else begin();
    };
    const end = () => {
      clearTimeout(hold);
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", drop);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", key, true);
      stop.current = null;
    };
    const land = (at: number) => {
      const wasOn = on;
      end();
      if (!wasOn) return;
      const between = at > from ? boxes.slice(from + 1, at + 1) : boxes.slice(at, from);
      const shift = between.reduce((sum, b) => sum + b.width, 0) * (at > from ? 1 : -1);
      el.style.transition = calm() ? "none" : `transform ${MOVE_MS}ms ${EASE}`;
      el.style.transform = shiftBy(shift);
      setState((s) => s && { ...s, to: at, landing: true });
      const done = () => {
        if (at === from) return setState(null);
        landed.current = true;
        const { version: was, onMove: moveSlide } = latest.current;
        // The drag ends with the new deck. In case that never comes, let go anyway.
        if (moveSlide(from, at)) return void setTimeout(() => setState((s) => (s?.version === was ? null : s)), 1500);
        landed.current = false;
        setState(null);
      };
      setTimeout(done, calm() ? 0 : MOVE_MS);
    };
    const drop = (ev: PointerEvent) => ev.pointerId === e.pointerId && land(to);
    const cancel = (ev: PointerEvent) => ev.pointerId === e.pointerId && land(from);
    const key = (ev: KeyboardEvent) => {
      if (ev.key !== "Escape" || !on) return;
      ev.stopPropagation();
      land(from);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", drop);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", key, true);
    stop.current = end;
  };

  return {
    drag,
    /** For child `i`: handlers, and how far it steps aside. */
    unit: (i: number) => {
      const aside = !drag || i === drag.from ? 0 : i > drag.from && i <= drag.to ? -drag.size : i < drag.from && i >= drag.to ? drag.size : 0;
      // The one held is moved by hand; React must not touch its transform.
      const style: CSSProperties = drag && i !== drag.from ? { transform: shiftBy(aside), transition: calm() ? "none" : `transform ${MOVE_MS}ms ${EASE}` } : {};
      return {
        "data-unit": "",
        style,
        onPointerDown: (e: ReactPointerEvent<HTMLElement>) => press(e, i),
        onDragStart: (e: React.DragEvent) => e.preventDefault(),
        onContextMenu: (e: React.MouseEvent) => stop.current && e.preventDefault(),
        onClickCapture: (e: React.MouseEvent) => {
          if (!dragged.current) return;
          dragged.current = false;
          e.stopPropagation();
          e.preventDefault();
        },
      };
    },
    /** Whether the last change of the row was a drop, whose slides are already in place. Asked once. */
    takeLanded: () => {
      const was = landed.current;
      landed.current = false;
      return was;
    },
  };
}
