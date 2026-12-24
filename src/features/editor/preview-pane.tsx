"use client";

import { useEffect, useRef } from "react";
import { slideFocusLine, slideLabel } from "@/domain/deck/queries";
import { transitionCss } from "@/domain/deck/slide-frame";
import { slideNumber } from "@/domain/deck/paginate";
import { useDeck } from "@/app-shell/deck-context";
import { Seg } from "@/components/common/controls";
import { Icon } from "@/components/common/icon";
import { SlideView } from "@/components/slide/slide-view";
import { useDeckActions } from "@/hooks/use-deck-actions";
import { cn } from "@/lib/utils";
import { useEditor } from "@/stores/editor";
import { useUi } from "@/stores/ui";
import { slideDrop } from "./image-drop";
import { useEditRenderOpts } from "./use-edit-render-opts";
import { useStudioHost } from "./studio-host";

function SlideActions({ i }: { i: number }) {
  const actions = useDeckActions();
  const { editSource } = useStudioHost();
  const sl = useDeck().deck.slides[i];
  const parts = sl?.parts ?? 1;
  const all = parts > 1 ? ` (all ${parts} parts)` : "";
  const items: [string, string, () => void, string?][] = [
    ["code", "Show in Markdown", () => sl && editSource(slideFocusLine(sl))],
    ["play", "Present from here", () => actions.present(i)],
    ["copy", `Duplicate slide${all}`, () => actions.duplicateSlide(i)],
    ["trash", `Delete slide${all}`, () => actions.deleteSlide(i), "hover:text-red-400"],
  ];
  return (
    <div className="flex items-center gap-0.5">
      {items.map(([icon, tip, on, cls]) => (
        <button key={icon} type="button" title={tip} onClick={on} aria-label={tip} className={cn("grid size-8 place-items-center rounded-md text-base text-muted-foreground hover:bg-accent hover:text-foreground", cls)}>
          <Icon name={icon} />
        </button>
      ))}
    </div>
  );
}

function AllSlides() {
  const { deck, look, current } = useDeck();
  const opts = useEditRenderOpts();
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  useEffect(() => {
    refs.current[current]?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [current]);
  return (

    <div className="flex flex-col gap-6">
      {deck.slides.map((sl, i) => (
        <div key={i} ref={(el) => void (refs.current[i] = el)} className="flex flex-col gap-2">
          <div className="flex items-center gap-2 text-xs">
            <span className={cn("font-mono", i === current ? "text-blue-400" : "text-muted-foreground")}>{slideNumber(i)}</span>
            <span className="flex-1 truncate text-foreground/85">{slideLabel(sl, i)}</span>
            {(sl.parts ?? 1) > 1 && <span className="rounded bg-card px-1.5 text-[10px] text-muted-foreground" title="Too long for one slide, so it continues on the next. Add <!-- split: false --> to keep it on one slide.">part {(sl.part ?? 0) + 1} of {sl.parts}</span>}
            {sl.imported && <span className="rounded bg-card px-1.5 text-[10px] text-muted-foreground">⎘ {sl.imported}</span>}
            {sl.notes.trim() && (
              <span className="flex items-center gap-1 text-pink-400">
                <Icon name="note" /> Notes
              </span>
            )}
            <SlideActions i={i} />
          </div>
          <div {...slideDrop(i)} className={cn("rounded-[14px] p-0.5", i === current && "ring-1 ring-blue-500")}>
            <SlideView slide={sl} index={i} total={deck.slides.length} look={look} opts={opts} />
          </div>
          {sl.notes.trim() && <p className="rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">{sl.notes}</p>}
        </div>
      ))}
    </div>
  );
}

/** Why one slide in the Markdown shows as several, and the way out of it. */
function LongSlideNote({ i, parts }: { i: number; parts: number }) {
  const actions = useDeckActions();
  return (
    <p className="flex min-h-8 flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center text-xs text-muted-foreground">
      This slide is too long, so it continues over {parts} slides.
      {actions.canSplit(i) && (
        <button type="button" onClick={() => actions.splitSlide(i)} className="font-medium text-blue-400 hover:text-blue-300 hover:underline">
          Make each section a slide
        </button>
      )}
    </p>
  );
}

function FocusSlide() {
  const { deck, look, current, options } = useDeck();
  const seed = useEditor((s) => s.focusSeed);
  const set = useEditor((s) => s.set);
  const actions = useDeckActions();
  const i = Math.min(current, deck.slides.length - 1);
  const sl = deck.slides[i];
  const opts = useEditRenderOpts(true, seed);
  if (!sl) return null;
  const go = (k: number) => {
    if (!deck.slides[k]) return;
    actions.jumpToSlide(k);
    set({ focusSeed: seed + 1 });
  };
  const parts = sl.parts ?? 1;
  // Title row and buttons, plus the note (two lines on phones) when there is one.
  const chrome = parts > 1 ? 148 : 96;
  return (
    // As wide as the pane, but no taller than fits with everything around the slide.
    <div className="mx-auto flex min-h-full w-full flex-col justify-center gap-3" style={{ maxWidth: `max(280px, calc((100cqh - ${chrome}px) * ${look.aspect}))` }}>
      <div className="flex h-8 items-center gap-2 text-[13px]">
        <span className="min-w-0 flex-1 truncate font-medium">{slideLabel(sl, i)}</span>
        <SlideActions i={i} />
      </div>
      <div key={seed} {...slideDrop(i)} className="rounded-lg shadow-xl ring-1 shadow-black/30 ring-border" style={{ animation: transitionCss(sl.dir.transition || options.transition) }}>
        <SlideView slide={sl} index={i} total={deck.slides.length} look={look} opts={opts} />
      </div>
      <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
        <button type="button" onClick={() => go(i - 1)} disabled={i === 0} className="grid size-9 place-items-center rounded-lg border border-border text-base hover:bg-accent disabled:opacity-40" aria-label="Previous slide">
          <Icon name="caret-left" />
        </button>
        <span className="w-16 text-center font-mono">
          {i + 1} / {deck.slides.length}
        </span>
        <button type="button" onClick={() => go(i + 1)} disabled={i === deck.slides.length - 1} className="grid size-9 place-items-center rounded-lg border border-border text-base hover:bg-accent disabled:opacity-40" aria-label="Next slide">
          <Icon name="caret-right" />
        </button>
        <button type="button" onClick={() => set({ focusSeed: seed + 1 })} className="ml-2 flex items-center gap-1 rounded-md px-2 py-1 hover:bg-accent">
          <Icon name="arrow-counter-clockwise" /> Replay
        </button>
      </div>
      {parts > 1 && <LongSlideNote i={i} parts={parts} />}
      {sl.notes.trim() && <p className="rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">{sl.notes}</p>}
    </div>
  );
}

/** `grow` is its share of the width next to the Markdown pane, whose divider then draws the border. */
export function PreviewPane({ grow }: { grow?: number }) {
  const { previewMode, set } = useUi();
  return (
    <div className={cn("flex min-h-0 min-w-0 flex-1 flex-col bg-muted/40", !grow && "border-l border-border")} style={grow ? { flexGrow: grow } : undefined}>
      <div className="flex h-11 shrink-0 items-center gap-2 border-b border-border px-4 text-xs text-muted-foreground">
        <Icon name="cursor-click" className="text-base" />
        <span className="min-w-0 flex-1 truncate">{useStudioHost().editMode === "slides" ? "Click any block to edit or restyle it · click a title to rename it" : "Click any block to restyle it"}</span>
        <Seg
          size="sm"
          value={previewMode}
          onChange={(v) => set({ previewMode: v })}
          options={[
            { id: "all", label: "All slides", icon: "rows" },
            { id: "focus", label: "One slide", icon: "frame-corners" },
          ]}
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-6 pt-4 pb-6 [container-type:size]">{previewMode === "focus" ? <FocusSlide /> : <AllSlides />}</div>
    </div>
  );
}
