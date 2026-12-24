"use client";

import { useSession } from "@/stores/session";
import { useUi } from "@/stores/ui";

/** The row of slide thumbnails; the choice is kept in this browser. */
export function useStrip() {
  const on = useUi((s) => s.stripOn);
  const toggle = () => {
    useUi.getState().set({ stripOn: !on });
    const { prefs, set } = useSession.getState();
    set({ prefs: { ...prefs, slideStrip: !on } });
  };
  return { on, toggle };
}
