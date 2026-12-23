"use client";

import { useLayoutEffect, useRef, useState } from "react";

/** Scale of the slide's content. Pictures, whose width is a share of the slide, shrink by it too. */
export const FIT_VAR = "--m2s-fit";

/**
 * Safety net for pagination estimates: if a slide's content still overflows
 * once rendered, scale it down (CSS zoom) until it fits. Ratios are measured
 * in container units, so the result is independent of the thumbnail size.
 */
export function useFitToSlide(deps: unknown[], baseZoom: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(1);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el?.children.length) return;
    // Always measure at full size: content that was already shrunk would seem to fit, and be reset.
    const before = [el.style.zoom, el.style.getPropertyValue(FIT_VAR)];
    el.style.zoom = String(baseZoom);
    el.style.setProperty(FIT_VAR, "1");
    const cs = getComputedStyle(el);
    const pad = parseFloat(cs.paddingTop);
    const avail = el.clientHeight - pad - parseFloat(cs.paddingBottom);
    const top = el.getBoundingClientRect().top + pad * baseZoom;
    const kids = [...el.children].map((c) => c.getBoundingClientRect());
    // Centred content overflows at the top as well.
    const used = (Math.max(...kids.map((r) => r.bottom)) - Math.min(top, ...kids.map((r) => r.top))) / baseZoom;
    el.style.zoom = before[0];
    el.style.setProperty(FIT_VAR, before[1]);
    if (avail <= 0) return;
    const next = used > avail + 1 ? Math.max(0.45, (avail / used) * 0.98) : 1;
    if (Math.abs(next - fit) > 0.01) setFit(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-measure when the slide content changes
  }, deps);
  return { ref, fit };
}
