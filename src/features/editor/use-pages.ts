"use client";

import { useSession } from "@/stores/session";
import { useUi } from "@/stores/ui";

let from: DOMRect | null = null;

/** Where the current slide was when Pages was last switched. Asked once. */
export function takeSwitchedFrom() {
  const rect = from;
  from = null;
  return rect;
}

/** Pages on: one slide, with the row of pages below. Off: all slides below each other. Kept in this browser. */
export function usePages() {
  const on = useUi((s) => s.pagesOn);
  const toggle = () => {
    from = document.querySelector("[data-current-slide]")?.getBoundingClientRect() ?? null;
    useUi.getState().set({ pagesOn: !on });
    const { prefs, set } = useSession.getState();
    set({ prefs: { ...prefs, pages: !on } });
  };
  return { on, toggle };
}
