"use client";

import { useEffect, useRef } from "react";
import { slideFocusLine, slideLabel } from "@/domain/deck/queries";
import { transitionCss } from "@/domain/deck/slide-frame";
import { slideNumber } from "@/domain/deck/paginate";
import { useDeck } from "@/app-shell/deck-context";
import { toast } from "sonner";
import { Icon } from "@/components/common/icon";
import { SizeMenu } from "@/components/common/size-menu";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { SlideView } from "@/components/slide/slide-view";
import { useDeckActions } from "@/hooks/use-deck-actions";
import { cn } from "@/lib/utils";
import { useEditor } from "@/stores/editor";
import { useUi } from "@/stores/ui";
import { slideDrop } from "./image-drop";
import { useEditRenderOpts } from "./use-edit-render-opts";
import { toggleFullscreen, useFullscreen } from "./use-fullscreen";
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
  const zoom = useUi((s) => s.slideZoom);
  const i = Math.min(current, deck.slides.length - 1);
  const sl = deck.slides[i];
  const opts = useEditRenderOpts(true, seed);
  if (!sl) return null;
  const parts = sl.parts ?? 1;
  // The note (two lines on phones) when there is one.
  const chrome = parts > 1 ? 52 : 0;
  return (
    // As wide as the pane, but no taller than fits with everything around the slide.
    <div className="mx-auto flex min-h-full flex-col justify-center gap-3" style={{ width: `calc(max(280px, min(100cqw, (100cqh - ${chrome}px) * ${look.aspect})) * ${zoom / 100})` }}>
      <div key={seed} {...slideDrop(i)} className="rounded-lg shadow-xl ring-1 shadow-black/30 ring-border" style={{ animation: transitionCss(sl.dir.transition || options.transition) }}>
        <SlideView slide={sl} index={i} total={deck.slides.length} look={look} opts={opts} />
      </div>
      {parts > 1 && <LongSlideNote i={i} parts={parts} />}
      {sl.notes.trim() && <p className="rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">{sl.notes}</p>}
    </div>
  );
}

const ZOOMS = [50, 75, 100, 150, 200];
const TOOL = "grid size-8 shrink-0 place-items-center rounded-md text-base text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40";

/** What can be done with the slide in view. */
function SlideMenu({ i }: { i: number }) {
  const actions = useDeckActions();
  const { editSource } = useStudioHost();
  const sl = useDeck().deck.slides[i];
  const all = (sl?.parts ?? 1) > 1 ? ` (all ${sl!.parts} parts)` : "";
  if (!sl) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label="Slide actions" title="Slide actions" className={TOOL}>
        <Icon name="dots-three" className="text-lg" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuItem onClick={() => editSource(slideFocusLine(sl))}>
          <Icon name="code" /> Show in Markdown
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => actions.present(i)}>
          <Icon name="play" /> Present from here
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => useEditor.setState((s) => ({ focusSeed: s.focusSeed + 1 }))}>
          <Icon name="arrow-counter-clockwise" /> Replay animation
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => actions.duplicateSlide(i)}>
          <Icon name="copy" /> Duplicate slide{all}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => actions.deleteSlide(i)} className="text-red-400 focus:text-red-400">
          <Icon name="trash" /> Delete slide{all}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Which slide, how large, and what to do with it. */
function PreviewHeader() {
  const { deck, current } = useDeck();
  const actions = useDeckActions();
  const { previewMode, slideZoom, customOpen, set } = useUi();
  const full = useFullscreen();
  const n = deck.slides.length;
  const i = Math.min(current, n - 1);
  const go = (k: number) => {
    if (!deck.slides[k]) return;
    actions.jumpToSlide(k);
    useEditor.setState((s) => ({ focusSeed: s.focusSeed + 1 }));
  };
  const one = previewMode === "focus";
  return (
    <div role="toolbar" aria-label="Slides" className="@container/ph grid h-12 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2 border-b border-border px-2">
      <button type="button" aria-pressed={!one} title={one ? "Show all slides below each other" : "Show one slide"} aria-label="All slides" onClick={() => set({ previewMode: one ? "all" : "focus" })} className={cn("flex h-8 items-center gap-1.5 justify-self-start rounded-md px-2.5 text-[13px] text-muted-foreground hover:bg-accent hover:text-foreground", !one && "bg-accent text-foreground")}>
        <Icon name="rows" />
        <span className="hidden @[34rem]/ph:inline">All slides</span>
      </button>
      <div className="flex items-center gap-1 text-[13px]">
        <button type="button" onClick={() => go(i - 1)} disabled={i <= 0} aria-label="Previous slide" title="Previous slide" className={cn(TOOL, "ring-1 ring-border ring-inset")}>
          <Icon name="caret-left" />
        </button>
        <span className="min-w-14 text-center whitespace-nowrap tabular-nums">
          {n ? i + 1 : 0} / {n}
        </span>
        <button type="button" onClick={() => go(i + 1)} disabled={i >= n - 1} aria-label="Next slide" title="Next slide" className={cn(TOOL, "ring-1 ring-border ring-inset")}>
          <Icon name="caret-right" />
        </button>
      </div>
      <div className="flex min-w-0 items-center justify-self-end">
        <button type="button" aria-pressed={customOpen} aria-label="Design" title="Design: theme, fonts, backgrounds and motion" onClick={() => set({ customOpen: !customOpen })} className={cn("flex h-8 items-center gap-1.5 rounded-md px-2 text-[13px] text-muted-foreground hover:bg-accent hover:text-foreground", customOpen && "bg-accent text-foreground")}>
          <Icon name="paint-brush" className="text-base" />
          <span className="hidden @[34rem]/ph:inline">Design</span>
        </button>
        {one && <SizeMenu label="Slide size" value={slideZoom} sizes={ZOOMS} names={{ 100: "Fit" }} onChange={(v) => set({ slideZoom: v })} className="hidden h-8 items-center gap-1.5 rounded-md px-2 text-[13px] text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring @[26rem]/ph:flex" />}
        <button type="button" aria-label={full ? "Leave full screen" : "Full screen"} title={full ? "Leave full screen (Esc)" : "Full screen"} onClick={() => void toggleFullscreen().catch(() => toast("This page can't go full screen here"))} className={cn(TOOL, "hidden @[26rem]/ph:grid")}>
          <Icon name={full ? "corners-in" : "corners-out"} />
        </button>
        <SlideMenu i={i} />
      </div>
    </div>
  );
}

/** `grow` is its share of the width next to the Markdown pane, whose divider then draws the border. */
export function PreviewPane({ grow }: { grow?: number }) {
  const focus = useUi((s) => s.previewMode === "focus");
  return (
    <div className={cn("flex min-h-0 min-w-0 flex-1 flex-col bg-muted/40", !grow && "border-l border-border")} style={grow ? { flexGrow: grow } : undefined}>
      <PreviewHeader />
      <div className="min-h-0 flex-1 overflow-auto px-5 py-4 [container-type:size]">{focus ? <FocusSlide /> : <AllSlides />}</div>
    </div>
  );
}
