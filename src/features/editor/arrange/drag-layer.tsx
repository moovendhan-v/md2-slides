"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { useDeck } from "@/app-shell/deck-context";
import { Icon } from "@/components/common/icon";
import { useBlockActions } from "@/hooks/use-block-actions";
import { portalRoot } from "@/lib/portal";
import { cn } from "@/lib/utils";
import { shown, useDrag } from "./drag";
import { dragBlock } from "./drag-block";
import { SpacingHandles } from "./spacing-handles";

/** Blocks can be dragged on the slides, new ones onto them, and the space around them pulled. */
export function DragLayer() {
  const { deck } = useDeck();
  const { held, x, y, drop } = useDrag();
  const { move } = useBlockActions();
  useEffect(() => void (shown.deck = deck), [deck]);

  // With a mouse, a block is dragged by any part of it. A finger scrolls there, and uses the grip.
  useEffect(() => {
    const press = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const el = e.target as Element;
      const at = el.closest?.<HTMLElement>("[data-preview-pane] [data-block]");
      if (!at || at.closest("[inert]") || el.closest("[data-typing], input, textarea, a, video")) return;
      const b = deck.slides.flatMap((s) => (s.imported ? [] : s.groups.flat())).find((g) => (g.source ?? g).line === +at.dataset.block!);
      if (b) dragBlock(e, b, move);
    };
    // Pictures and links have a drag of the browser's own.
    const native = (e: DragEvent) => (e.target as Element).closest?.("[data-preview-pane] [data-block]") && e.preventDefault();
    document.addEventListener("pointerdown", press);
    document.addEventListener("dragstart", native);
    return () => {
      document.removeEventListener("pointerdown", press);
      document.removeEventListener("dragstart", native);
    };
  }, [deck, move]);

  return createPortal(
    <>
      {!held && <SpacingHandles />}
      {held && (
        <div className="pointer-events-none fixed inset-0 z-50" data-dragging>
          {drop && (
            <div
              data-drop-mark={drop.kind}
              className={cn("absolute rounded-full", drop.kind === "slide" ? "rounded-lg border-2 border-blue-500 bg-blue-500/15" : "bg-blue-500 shadow-[0_0_0_3px_rgba(59,130,246,.25)]")}
              style={{ left: drop.mark.x, top: drop.mark.y, width: drop.mark.w, height: drop.mark.h }}
            />
          )}
          <div className="absolute flex items-center gap-2 rounded-lg border border-border bg-popover px-2.5 py-1.5 text-[13px] font-medium whitespace-nowrap text-popover-foreground shadow-xl shadow-black/40" style={{ left: x + 14, top: y + 14 }}>
            <Icon name={held.icon} className="text-base text-blue-400" /> {held.label}
            <span className="font-normal text-muted-foreground">{drop ? drop.label : "Drop it on a slide"}</span>
          </div>
        </div>
      )}
    </>,
    portalRoot() ?? document.body,
  );
}
