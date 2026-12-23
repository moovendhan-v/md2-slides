"use client";

import { useMemo } from "react";
import type { Slide } from "@/engine/types";
import type { Look } from "@/domain/deck/look";
import { customDocument, slideData } from "@/domain/deck/custom-layout";
import { LAYOUT_SANDBOX } from "@/domain/deck/layout-runtime";
import { useEngine } from "@/engine/provider";
import { useLayoutStore } from "@/stores/layouts";
import { useAsset } from "./use-asset";

/** Sandboxed iframe rendering a `custom:<id>` HTML + Tailwind layout. */
export function CustomLayout({ id, slide, look, overrides }: { id: string; slide: Slide; look: Look; overrides?: Record<string, { html: string }> }) {
  const engine = useEngine();
  const def = useLayoutStore((s) => overrides?.[id] ?? s.layouts[id]);
  const data = useMemo(() => slideData(slide), [slide]);
  const image = useAsset(data.image);
  const doc = useMemo(
    () => (def ? customDocument(def.html, { ...data, image }, look, (html, d) => engine.fillTemplate(html, d)) : ""),
    [def, data, image, look, engine],
  );
  if (!def) return null;
  return (
    <iframe
      srcDoc={doc}
      title="Custom layout"
      sandbox={LAYOUT_SANDBOX}
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0, pointerEvents: "none", background: "transparent" }}
    />
  );
}
