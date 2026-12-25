"use client";

import { useLayoutEffect, type RefObject } from "react";

export interface Places {
  block: HTMLElement;
  row: HTMLElement | null;
}

/** The elements on the slide in view that show what is chosen. */
export function findPlaces(line: number, part: string | undefined, row: number | undefined): Places | null {
  // Several when a long slide is shown whole.
  const slides = [...document.querySelectorAll<HTMLElement>("[data-current-slide]")];
  const slide = slides.find((s) => s.querySelector(`[data-block="${line}"]${row === undefined ? "" : ` [data-row="${row}"]`}`)) ?? slides[0];
  if (!slide) return null;
  if (part) {
    const el = slide.querySelector<HTMLElement>(`[data-part="${part}"]`);
    return el && { block: el, row: null };
  }
  const all = [...slide.querySelectorAll<HTMLElement>(`[data-block="${line}"]`)];
  const own = row === undefined ? undefined : all.map((b) => [b, b.querySelector<HTMLElement>(`[data-row="${row}"]`)] as const).find(([, r]) => r);
  return own ? { block: own[0], row: own[1] } : all[0] ? { block: all[0], row: null } : null;
}

/** Calls `place` before every frame in which something may have moved: slides glide, scroll and grow while typing. */
export function usePlace(on: boolean, place: () => void, latest: RefObject<(() => void) | null>) {
  useLayoutEffect(() => {
    latest.current = place;
  });
  useLayoutEffect(() => {
    if (!on) return;
    let frame = 0;
    const tick = () => {
      latest.current?.();
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [on, latest]);
}
