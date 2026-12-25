"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { thumbLook } from "@/domain/deck/look";
import { slideLabel } from "@/domain/deck/queries";
import { slideNumber } from "@/domain/deck/paginate";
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

/** Transition into slide `i`: an arrow between pages, blue when the slide has its own. Click to change. */
function TransitionChip({ i, value, own, hidden }: { i: number; value: string; own: boolean; hidden: boolean }) {
  const picking = useEditor((s) => s.transitionPick?.index === i);
  const set = useEditor((s) => s.set);
  const label = value === "none" ? "cut" : value;
  const tip = `Transition into slide ${i + 1}: ${label}${own ? "" : " (deck default)"}. Click to change`;
  return (
    <button
      type="button"
      title={tip}
      aria-label={tip}
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        set({ transitionPick: picking ? null : { index: i, x: r.left, y: r.top } });
      }}
      className={cn(
        "grid h-10 w-6 place-items-center rounded-md text-xs transition hover:bg-accent hover:text-foreground",
        hidden && "opacity-0",
        picking ? "bg-blue-500/15 text-blue-300" : own ? "text-blue-400" : "text-muted-foreground/50",
      )}
    >
      <Icon name="arrow-right" />
    </button>
  );
}

/** The pages along the bottom: click to open one, drag it (or Alt+← →) to another place. */
export function SlideStrip() {
  const { deck, look, current, options } = useDeck();
  const actions = useDeckActions();
  const units = useSlideUnits();
  const comments = useOpenCounts();
  const openModal = useUi((s) => s.openModal);
  const lk = useMemo(() => thumbLook(look), [look]);
  const row = useRef<HTMLElement>(null);
  const place = useRef<HTMLDivElement>(null);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const move = (a: number, b: number, jump = true) => !!units[a] && !!units[b] && actions.moveSlide(units[a].from, units[b].from, jump);
  const { drag, unit, takeLanded } = useStripDrag({ scroller: row, version: deck, onMove: move });
  useGlide(place, units.map((u) => u.key).join(" "), takeLanded);
  /** A page moved with the keyboard keeps the focus, which the browser drops when it changes place. */
  const refocus = useRef<HTMLButtonElement | null>(null);
  useLayoutEffect(() => {
    if (refocus.current?.isConnected) refocus.current.focus({ preventScroll: true });
    refocus.current = null;
  }, [units]);
  useEffect(() => {
    const [el, box] = [refs.current[current], row.current];
    if (!el || !box) return;
    // By hand: scrollIntoView would also scroll whatever page the editor is part of.
    const [r, b] = [el.getBoundingClientRect(), box.getBoundingClientRect()];
    const by = r.left < b.left + 40 ? r.left - b.left - 40 : r.right > b.right - 40 ? r.right - b.right + 40 : 0;
    if (by) box.scrollBy({ left: by, behavior: calm() ? "auto" : "smooth" });
  }, [current, units.length]);

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, u: number) => {
    const by = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    if (!by || !e.altKey) return;
    // Alt+← is "back" in some browsers.
    e.preventDefault();
    if (move(u, u + by, false)) refocus.current = e.currentTarget;
  };

  return (
    <nav ref={row} aria-label="Slides" className="relative flex shrink-0 overflow-x-auto overflow-y-hidden border-t border-border bg-background px-3 pt-3.5 pb-2 select-none">
      <div ref={place} className="relative mx-auto flex items-start">
        {units.map((u, k) => {
          const first = deck.slides[u.from];
          const held = drag?.from === k;
          return (
            <div key={u.key} {...unit(k)} data-glide={u.key} className={cn("flex shrink-0 items-start", held && "z-10", drag ? "cursor-grabbing" : "cursor-grab")}>
              {/* The first page has no transition, but keeps the room so all are equally wide. */}
              <span className="grid h-[72px] w-9 shrink-0 place-items-center">
                {k > 0 && <TransitionChip i={u.from} value={first.dir.transition || options.transition} own={!!first.dir.transition} hidden={!!drag} />}
              </span>
              <div className={cn("flex items-start gap-1.5 transition-[scale,filter] duration-200", held && !drag!.landing && "scale-105 drop-shadow-[0_10px_16px_rgba(0,0,0,.55)]")}>
                {deck.slides.slice(u.from, u.from + u.count).map((sl, part) => {
                  const i = u.from + part;
                  const now = i === current;
                  return (
                    <button
                      key={part}
                      ref={(el) => void (refs.current[i] = el)}
                      data-page-drop={i}
                      type="button"
                      onClick={() => actions.jumpToSlide(i)}
                      onKeyDown={(e) => onKeyDown(e, k)}
                      title={sl.imported ? `From ${sl.imported}` : "Drag to arrange (Alt+← →)"}
                      aria-label={`Slide ${i + 1}: ${slideLabel(sl, i)}`}
                      aria-current={now || undefined}
                      aria-keyshortcuts="Alt+ArrowLeft Alt+ArrowRight"
                      className="group flex w-32 shrink-0 cursor-[inherit] flex-col items-center gap-1.5 rounded-lg outline-none"
                    >
                      <div className={cn("pointer-events-none relative w-full rounded-lg ring-offset-2 ring-offset-background transition-shadow duration-200 group-focus-visible:ring-2 group-focus-visible:ring-ring", now ? "ring-2 ring-blue-500" : "ring-1 ring-border group-hover:ring-muted-foreground/60")}>
                        <SlideView slide={sl} index={i} total={deck.slides.length} look={lk} />
                        <CommentCount n={comments.get(i)} />
                      </div>
                      <span className={cn("text-[11px] leading-none tabular-nums transition-colors", now ? "text-blue-400" : "text-muted-foreground")}>{slideNumber(i)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
        <button type="button" onClick={() => openModal("newSlide")} className="ml-9 grid h-[72px] w-24 shrink-0 place-items-center rounded-lg border border-dashed border-input text-muted-foreground transition-colors hover:border-muted-foreground hover:text-foreground" aria-label="Add slide" title="Add a slide">
          <Icon name="plus" />
        </button>
      </div>
      <TransitionPicker />
    </nav>
  );
}

/** The row rises when Pages is switched on, and sinks behind the status bar when it is switched off. */
export function Pages({ on }: { on: boolean }) {
  const [shown, setShown] = useState(on);
  const [still, setStill] = useState(true);
  if (on && !shown) {
    setShown(true);
    setStill(false);
  }
  useEffect(() => {
    if (on || !shown) return;
    const t = setTimeout(() => setShown(false), calm() ? 0 : 220);
    return () => clearTimeout(t);
  }, [on, shown]);
  if (!on && !shown) return null;
  return (
    // Leaving, it no longer takes room: the slides already have it.
    <div className={cn("relative shrink-0", !on && "h-0")} inert={!on || undefined}>
      <div className={cn("overflow-hidden", !on && "absolute inset-x-0 bottom-0 z-10")}>
        <div className={!on ? "ui-sink" : still ? undefined : "ui-rise"}>
          <SlideStrip />
        </div>
      </div>
    </div>
  );
}
