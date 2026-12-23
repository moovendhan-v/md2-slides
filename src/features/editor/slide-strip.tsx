"use client";

import { Fragment, useEffect, useMemo, useRef } from "react";
import { thumbLook } from "@/domain/deck/look";
import { slideLabel } from "@/domain/deck/queries";
import { slideNumber } from "@/domain/deck/paginate";
import { useDeck } from "@/app-shell/deck-context";
import { Icon } from "@/components/common/icon";
import { SlideView } from "@/components/slide/slide-view";
import { useDeckActions } from "@/hooks/use-deck-actions";
import { cn } from "@/lib/utils";
import { useEditor } from "@/stores/editor";
import { useUi } from "@/stores/ui";
import { TransitionPicker } from "./transition-picker";

/** Transition into slide `i`: an arrow between thumbnails, blue when the slide has its own. Click to change. */
function TransitionChip({ i, value, own }: { i: number; value: string; own: boolean }) {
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
        "grid h-[63px] w-6 shrink-0 place-items-center self-start rounded-md text-xs transition-colors hover:bg-accent hover:text-foreground",
        picking ? "bg-blue-500/15 text-blue-300" : own ? "text-blue-400" : "text-muted-foreground/60",
      )}
    >
      <Icon name="arrow-right" />
    </button>
  );
}

/** Bottom film strip with the transition between each pair of thumbnails. */
export function SlideStrip() {
  const { deck, look, current, options } = useDeck();
  const actions = useDeckActions();
  const openModal = useUi((s) => s.openModal);
  const lk = useMemo(() => thumbLook(look), [look]);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => {
    refs.current[current]?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
  }, [current]);


  return (
    <nav aria-label="Slides" className="flex h-[98px] shrink-0 items-start gap-1 overflow-x-auto border-t border-border bg-background px-3 pt-2">
      {deck.slides.map((sl, i) => (
        <Fragment key={i}>
          {/* Parts of one long slide share its settings, so there is no transition to choose between them. */}
          {(sl.part ?? 0) > 0 ? (
            <span aria-hidden title="Same slide, continued" className="-mx-1 mt-[31px] h-px w-4 shrink-0 bg-muted-foreground/50" />
          ) : i > 0 && <TransitionChip i={i} value={sl.dir.transition || options.transition} own={!!sl.dir.transition} />}
          <button ref={(el) => void (refs.current[i] = el)} type="button" onClick={() => actions.jumpToSlide(i)} aria-label={`Slide ${i + 1}: ${slideLabel(sl, i)}`} aria-current={i === current || undefined} className="flex w-28 shrink-0 flex-col gap-1">
            <div className={cn("w-full rounded-md", i === current ? "ring-2 ring-blue-500" : "ring-1 ring-border hover:ring-ring")}>
              <SlideView slide={sl} index={i} total={deck.slides.length} look={lk} />
            </div>
            <span className={cn("text-[11px] tabular-nums", i === current ? "text-blue-400" : "text-muted-foreground")}>{slideNumber(i)}</span>
          </button>
        </Fragment>
      ))}
      <button type="button" onClick={() => openModal("newSlide")} className="grid h-[63px] w-20 shrink-0 place-items-center rounded-md border border-dashed border-input text-muted-foreground hover:text-foreground" aria-label="Add slide">
        <Icon name="plus" />
      </button>
      <TransitionPicker />
    </nav>
  );
}
