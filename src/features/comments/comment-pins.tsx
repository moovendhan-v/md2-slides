"use client";

import { useRef } from "react";
import { createPortal } from "react-dom";
import { useDeck } from "@/app-shell/deck-context";
import { Icon } from "@/components/common/icon";
import { findPlaces, usePlace } from "@/features/editor/inline/use-place";
import { portalRoot } from "@/lib/portal";
import { cn } from "@/lib/utils";
import { useComments } from "@/stores/comments";
import { useUi } from "@/stores/ui";
import { useThreads, type PlacedThread } from "./use-threads";

/** Marks the blocks of the slide in view that have open comments. */
export function CommentPins() {
  const { deck, current } = useDeck();
  const threads = useThreads();
  const active = useComments((s) => s.active);
  const busy = useUi((s) => !!s.modal);
  const refs = useRef(new Map<number, HTMLElement>());
  const placeNow = useRef<(() => void) | null>(null);
  const pins = new Map<number, PlacedThread[]>();
  if (!busy && !deck.slides[current]?.imported) for (const t of threads) if (!t.done && t.index === current && t.target !== undefined) pins.set(t.target, [...(pins.get(t.target) ?? []), t]);
  const place = () => {
    for (const line of pins.keys()) {
      const el = refs.current.get(line);
      if (!el) continue;
      const block = findPlaces(line, undefined, undefined)?.block;
      const [r, pane] = [block?.getBoundingClientRect(), block?.closest("[data-preview-pane]")?.getBoundingClientRect()];
      const seen = !!r && !!pane && r.width > 0 && r.top > pane.top - 4 && r.top < pane.bottom - 12;
      el.style.visibility = seen ? "visible" : "hidden";
      if (seen) el.style.transform = `translate(${Math.round(Math.min(r.right - 14, pane.right - 34))}px, ${Math.round(r.top - 14)}px)`;
    }
  };
  usePlace(pins.size > 0, place, placeNow);
  if (!pins.size) return null;
  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-20">
      {[...pins].map(([line, list]) => (
        <button
          key={line} type="button" data-keep-chosen
          ref={(el) => void (el ? refs.current.set(line, el) : refs.current.delete(line))}
          aria-label={`${list.length} comment${list.length > 1 ? "s" : ""} on the ${list[0].about}`} title={`${list[0].author}: ${list[0].text}`}
          onClick={() => {
            useUi.getState().set({ commentsOpen: true });
            useComments.setState({ active: { line: list[0].line, raw: list[0].raw } });
          }}
          className={cn("pointer-events-auto absolute top-0 left-0 flex h-7 min-w-7 items-center justify-center gap-1 rounded-full rounded-bl-sm bg-amber-400 px-1.5 text-xs font-semibold text-zinc-950 shadow-lg ring-2 shadow-black/30 outline-none hover:bg-amber-300 focus-visible:ring-blue-500", list.some((t) => t.raw === active?.raw) ? "ring-blue-500" : "ring-background")}
        >
          <Icon name="chat-circle-text" className="text-sm" />
          {list.length > 1 && list.length}
        </button>
      ))}
    </div>,
    portalRoot() ?? document.body,
  );
}

/** How many open comments a slide has, on its picture in the row of pages. */
export function CommentCount({ n }: { n: number | undefined }) {
  if (!n) return null;
  return (
    <span className="absolute -top-1.5 -right-1.5 z-10 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-amber-400 px-1 text-[10px] font-semibold text-zinc-950 tabular-nums ring-2 ring-background">
      <span className="sr-only">Open comments: </span>
      {n}
    </span>
  );
}
