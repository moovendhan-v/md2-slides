"use client";

import { useRef } from "react";
import { DEFAULT_SPLIT, useSession } from "@/stores/session";

const clamp = (n: number) => Math.round(Math.min(75, Math.max(25, n)));

/** Drag (or use the arrow keys) to share the width between the Markdown and the slide. Double-click resets. */
export function PaneDivider() {
  const pct = useSession((s) => s.splitPct);
  const set = useSession((s) => s.set);
  const el = useRef<HTMLDivElement>(null);
  const resize = (x: number) => {
    const left = el.current?.previousElementSibling?.getBoundingClientRect();
    const right = el.current?.nextElementSibling?.getBoundingClientRect();
    if (left && right) set({ splitPct: clamp(((x - left.left) / (right.right - left.left)) * 100) });
  };
  return (
    <div
      ref={el}
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize Markdown and slide"
      aria-valuenow={pct}
      aria-valuemin={25}
      aria-valuemax={75}
      tabIndex={0}
      title="Drag to resize. Double-click to reset"
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && resize(e.clientX)}
      onDoubleClick={() => set({ splitPct: DEFAULT_SPLIT })}
      onKeyDown={(e) => {
        const step = e.key === "ArrowLeft" ? -5 : e.key === "ArrowRight" ? 5 : 0;
        if (!step) return;
        e.preventDefault();
        set({ splitPct: clamp(pct + step) });
      }}
      className="group relative z-10 -mx-1.5 flex w-3 shrink-0 cursor-col-resize touch-none items-center justify-center outline-none"
    >
      <span className="absolute inset-y-0 w-px bg-border group-hover:w-0.5 group-hover:bg-blue-500 group-focus-visible:w-0.5 group-focus-visible:bg-blue-500 group-active:bg-blue-500" />
      <span className="relative h-8 w-1 rounded-full bg-muted-foreground/50 group-hover:bg-blue-500 group-focus-visible:bg-blue-500" />
    </div>
  );
}
