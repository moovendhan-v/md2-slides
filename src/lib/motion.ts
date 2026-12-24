"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";

/** Quick start, soft landing. Everything in the editor moves with this. */
export const EASE = "cubic-bezier(.2,.8,.2,1)";
export const MOVE_MS = 260;

export const calm = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

const play = (el: HTMLElement, from: Keyframe, ms = MOVE_MS) => el.animate([from, {}], { duration: ms, easing: EASE });

/**
 * Children marked `data-glide={key}` glide to their new place when the list changes (`order`), and new
 * ones grow in. The container must be positioned. `skip` is asked once per change.
 */
export function useGlide(container: RefObject<HTMLElement | null>, order: string, skip?: () => boolean) {
  const seen = useRef<{ order: string; at: Map<string, [number, number]> } | null>(null);
  // After every render, so the last known places are never old.
  useLayoutEffect(() => {
    const els = [...(container.current?.querySelectorAll<HTMLElement>("[data-glide]") ?? [])];
    const at = new Map(els.map((el) => [el.dataset.glide!, [el.offsetLeft, el.offsetTop] as [number, number]]));
    const old = seen.current;
    seen.current = { order, at };
    if (!old || old.order === order || skip?.() || calm()) return;
    // Another deck: nothing to follow.
    if (![...at.keys()].some((k) => old.at.has(k))) return;
    for (const el of els) {
      const was = old.at.get(el.dataset.glide!);
      const [x, y] = at.get(el.dataset.glide!)!;
      if (!was) play(el, { opacity: 0, transform: "scale(.85)" });
      else if (was[0] !== x || was[1] !== y) play(el, { transform: `translate(${was[0] - x}px, ${was[1] - y}px)` });
    }
  });
}

/** Let `el` grow or shrink out of the place another picture of the same thing had. */
export function morph(el: HTMLElement, from: DOMRect) {
  if (calm() || !from.width) return;
  // Its own entrance would fight with this.
  el.getAnimations().forEach((a) => a.finish());
  const to = el.getBoundingClientRect();
  if (!to.width) return;
  el.animate([{ transformOrigin: "0 0", transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width})` }, { transformOrigin: "0 0", transform: "none" }], { duration: 320, easing: EASE });
}
