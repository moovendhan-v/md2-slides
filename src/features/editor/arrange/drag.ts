import { create } from "zustand";
import type { Deck } from "@/engine/types";
import { stopTyping } from "../inline/typing";
import { dropAt, type Drop } from "./drop-place";

interface Held {
  label: string;
  icon: string;
  /** Line of the block, when it is one of the deck and not a new one. */
  line?: number;
}

interface DragState {
  held: Held | null;
  x: number;
  y: number;
  drop: Drop | null;
}

/** What is being dragged onto or around the slides, if anything. */
export const useDrag = create<DragState>(() => ({ held: null, x: 0, y: 0, drop: null }));

/** The deck as it is shown now. Kept up to date by `DragLayer`. */
export const shown: { deck: Deck | null } = { deck: null };

const SLOP = 5;
const EDGE = 48;

let stop: (() => void) | null = null;

/** From a press on something: it is dragged once the pointer moves, and `onDrop` is called where it is let go. */
export function pressToDrag(e: PointerEvent, held: Held, onDrop: (d: Drop) => void) {
  if (e.button !== 0 || !e.isPrimary || stop) return;
  const [x0, y0] = [e.clientX, e.clientY];
  let on = false;
  let frame = 0;
  let [x, y] = [x0, y0];
  const look = () => {
    if (shown.deck) useDrag.setState({ held, x, y, drop: dropAt(shown.deck, x, y, held.line) });
  };
  /** Near its top and bottom, the pane scrolls along. */
  const along = () => {
    const pane = document.querySelector<HTMLElement>("[data-preview-pane]");
    const r = pane?.getBoundingClientRect();
    if (pane && r && x > r.left && x < r.right && y > r.top - EDGE && y < r.bottom + EDGE) {
      const by = Math.min(0, y - r.top - EDGE) || Math.max(0, y - r.bottom + EDGE);
      const was = pane.scrollTop;
      if (by) pane.scrollTop += Math.max(-14, Math.min(14, by / 3));
      if (pane.scrollTop !== was) look();
    }
    frame = requestAnimationFrame(along);
  };
  const move = (ev: PointerEvent) => {
    if (ev.pointerId !== e.pointerId) return;
    [x, y] = [ev.clientX, ev.clientY];
    if (!on) {
      if (Math.hypot(x - x0, y - y0) < SLOP) return;
      on = true;
      stopTyping();
      getSelection()?.removeAllRanges();
      document.documentElement.classList.add("m2s-dragging");
      frame = requestAnimationFrame(along);
    }
    look();
  };
  const end = () => {
    cancelAnimationFrame(frame);
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", end);
    window.removeEventListener("keydown", key, true);
    document.documentElement.classList.remove("m2s-dragging");
    stop = null;
    if (!on) return;
    useDrag.setState({ held: null, drop: null });
    // The click that follows is not one.
    const click = (ev: MouseEvent) => {
      ev.stopPropagation();
      ev.preventDefault();
    };
    window.addEventListener("click", click, { capture: true, once: true });
    setTimeout(() => window.removeEventListener("click", click, true), 0);
  };
  const up = (ev: PointerEvent) => {
    if (ev.pointerId !== e.pointerId) return;
    const { drop } = useDrag.getState();
    const dropped = on && drop;
    end();
    if (dropped) onDrop(dropped);
  };
  const key = (ev: KeyboardEvent) => {
    if (ev.key !== "Escape" || !on) return;
    ev.preventDefault();
    ev.stopPropagation();
    end();
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", end);
  window.addEventListener("keydown", key, true);
  stop = end;
}
