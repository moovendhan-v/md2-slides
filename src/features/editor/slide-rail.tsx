"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, type KeyboardEvent } from "react";
import { thumbLook } from "@/domain/deck/look";
import { slideLabel } from "@/domain/deck/queries";
import { useDeck } from "@/app-shell/deck-context";
import { Icon } from "@/components/common/icon";
import { SlideView } from "@/components/slide/slide-view";
import { CommentCount } from "@/features/comments/comment-pins";
import { useOpenCounts } from "@/features/comments/use-threads";
import { useDeckActions } from "@/hooks/use-deck-actions";
import { useSlideUnits } from "@/hooks/use-slide-units";
import { calm, useGlide } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { useEditor } from "@/stores/editor";
import { useUi } from "@/stores/ui";
import { TransitionPicker } from "./transition-picker";
import { useStripDrag } from "./use-strip-drag";

/** The pages on the left of the canvas: click to open one, drag it (or Alt+↑ ↓) to another place. */
export function SlideRail() {
  const { deck, look, current, options } = useDeck();
  const actions = useDeckActions();
  const units = useSlideUnits();
  const comments = useOpenCounts();
  const openModal = useUi((s) => s.openModal);
  const pick = useEditor((s) => s.transitionPick);
  const lk = useMemo(() => thumbLook(look), [look]);
  const box = useRef<HTMLElement>(null);
  const place = useRef<HTMLDivElement>(null);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const move = (a: number, b: number, jump = true) => !!units[a] && !!units[b] && actions.moveSlide(units[a].from, units[b].from, jump);
  const { drag, unit, takeLanded } = useStripDrag({ scroller: box, version: deck, onMove: move, vertical: true });
  useGlide(place, units.map((u) => u.key).join(" "), takeLanded);
  const refocus = useRef<HTMLButtonElement | null>(null);
  useLayoutEffect(() => {
    if (refocus.current?.isConnected) refocus.current.focus({ preventScroll: true });
    refocus.current = null;
  }, [units]);
  useEffect(() => {
    const [el, b] = [refs.current[current], box.current];
    if (!el || !b) return;
    const [r, v] = [el.getBoundingClientRect(), b.getBoundingClientRect()];
    const by = r.top < v.top + 48 ? r.top - v.top - 48 : r.bottom > v.bottom - 24 ? r.bottom - v.bottom + 24 : 0;
    if (by) b.scrollBy({ top: by, behavior: calm() ? "auto" : "smooth" });
  }, [current, units.length]);
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, u: number) => {
    const by = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
    if (!by) return;
    e.preventDefault();
    if (e.altKey) {
      if (move(u, u + by, false)) refocus.current = e.currentTarget;
      return;
    }
    const i = refs.current.indexOf(e.currentTarget) + by;
    if (!deck.slides[i]) return;
    actions.jumpToSlide(i);
    refs.current[i]?.focus({ preventScroll: true });
  };
  return (
    <nav ref={box} aria-label="Slides" className="relative w-52 shrink-0 overflow-x-hidden overflow-y-auto border-r border-border bg-background pb-4 select-none">
      <div className="sticky top-0 z-20 flex h-12 items-center justify-between bg-background pr-2 pl-4 text-[13px] font-medium">
        Slides
        <button type="button" aria-label="Add slide" title="Add a slide after this one" onClick={() => openModal("newSlide")} className="grid size-8 place-items-center rounded-md text-base text-muted-foreground hover:bg-accent hover:text-foreground">
          <Icon name="plus" />
        </button>
      </div>
      <div ref={place} className="relative flex flex-col">
        {units.map((u, k) => {
          const held = drag?.from === k;
          const first = deck.slides[u.from];
          const own = !!first.dir.transition;
          const value = first.dir.transition || options.transition;
          const tip = `Transition into slide ${u.from + 1}: ${value === "none" ? "cut" : value}${own ? "" : " (deck default)"}. Click to change`;
          return (
            <div key={u.key} {...unit(k)} data-glide={u.key} className={cn("group/unit flex flex-col px-3 pb-3", held && "relative z-10", drag ? "cursor-grabbing" : "cursor-grab")}>
              {deck.slides.slice(u.from, u.from + u.count).map((sl, part) => {
                const i = u.from + part;
                const now = i === current;
                return (
                  <div key={part} className="flex items-start gap-2 not-first:pt-2">
                    <div className="flex w-5 shrink-0 flex-col items-center gap-1 pt-1 text-xs tabular-nums">
                      <span className={now ? "font-medium text-blue-400" : "text-muted-foreground"}>{i + 1}</span>
                      {part === 0 && k > 0 && (
                        <button
                          type="button" title={tip} aria-label={tip}
                          onClick={(e) => {
                            const r = e.currentTarget.getBoundingClientRect();
                            useEditor.getState().set({ transitionPick: pick?.index === i ? null : { index: i, x: r.right + 8, y: r.top } });
                          }}
                          className={cn("grid size-6 place-items-center rounded-md hover:bg-accent hover:text-foreground focus-visible:opacity-100", own ? "text-blue-400" : "text-muted-foreground opacity-0 group-hover/unit:opacity-100 pointer-coarse:opacity-100")}
                        >
                          <Icon name="arrow-down" />
                        </button>
                      )}
                    </div>
                    <button
                      ref={(el) => void (refs.current[i] = el)}
                      data-page-drop={i}
                      type="button"
                      onClick={() => actions.jumpToSlide(i)}
                      onKeyDown={(e) => onKeyDown(e, k)}
                      title={sl.imported ? `From ${sl.imported}` : "Drag to arrange (Alt+↑ ↓)"}
                      aria-label={`Slide ${i + 1}: ${slideLabel(sl, i)}`}
                      aria-current={now || undefined}
                      aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
                      className="group min-w-0 flex-1 cursor-[inherit] rounded-lg outline-none"
                    >
                      <div className={cn("pointer-events-none relative rounded-lg ring-offset-2 ring-offset-background transition-shadow duration-200 group-focus-visible:ring-2 group-focus-visible:ring-ring", now ? "ring-2 ring-blue-500" : "ring-1 ring-border group-hover:ring-muted-foreground/60", held && "shadow-xl shadow-black/50")}>
                        <SlideView slide={sl} index={i} total={deck.slides.length} look={lk} />
                        <CommentCount n={comments.get(i)} />
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
      <TransitionPicker />
    </nav>
  );
}
