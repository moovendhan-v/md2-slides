"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { slideFocusLine, slideLabel } from "@/domain/deck/queries";
import { slideNumber } from "@/domain/deck/paginate";
import { useDeck } from "@/app-shell/deck-context";
import { toast } from "sonner";
import { Icon } from "@/components/common/icon";
import { SizeMenu } from "@/components/common/size-menu";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { SlideStage } from "@/components/slide/slide-stage";
import { SlideView } from "@/components/slide/slide-view";
import { startComment, useThreads } from "@/features/comments/use-threads";
import { useDeckActions } from "@/hooks/use-deck-actions";
import { useSlideUnits } from "@/hooks/use-slide-units";
import { calm, morph, useGlide } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { useComments } from "@/stores/comments";
import { useEditor } from "@/stores/editor";
import { useHistory } from "@/stores/history";
import { useUi } from "@/stores/ui";
import { insertPlace } from "./editor-toolbar";
import { slideDrop } from "./image-drop";
import { useEditRenderOpts } from "./use-edit-render-opts";
import { toggleFullscreen, useFullscreen } from "./use-fullscreen";
import { takeSwitchedFrom } from "./use-pages";
import { useStudioHost } from "./studio-host";

/** `up` and `down`: the slides it can change places with. */
function SlideActions({ i, up, down }: { i: number; up?: number; down?: number }) {
  const actions = useDeckActions();
  const { editSource } = useStudioHost();
  const sl = useDeck().deck.slides[i];
  const parts = sl?.parts ?? 1;
  const all = parts > 1 ? ` (all ${parts} parts)` : "";
  const items: [string, string, (() => void) | undefined, string?][] = [
    ["caret-up", "Move slide up", up == null ? undefined : () => actions.moveSlide(i, up)],
    ["caret-down", "Move slide down", down == null ? undefined : () => actions.moveSlide(i, down)],
    ["code", "Show in Markdown", () => sl && editSource(slideFocusLine(sl))],
    ["play", "Present from here", () => actions.present(i)],
    ["copy", `Duplicate slide${all}`, () => actions.duplicateSlide(i)],
    ["trash", `Delete slide${all}`, () => actions.deleteSlide(i), "hover:text-red-400"],
  ];
  return (
    <div className="flex items-center gap-0.5">
      {items.map(([icon, tip, on, cls]) => (
        <button key={icon} type="button" title={tip} onClick={on} disabled={!on} aria-label={tip} className={cn("grid size-8 place-items-center rounded-md text-base text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-30", cls)}>
          <Icon name={icon} />
        </button>
      ))}
    </div>
  );
}

function AllSlides() {
  const { deck, look, current } = useDeck();
  const units = useSlideUnits();
  const opts = useEditRenderOpts();
  const list = useRef<HTMLDivElement>(null);
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  const arrived = useRef(false);
  useGlide(list, units.map((u) => u.key).join(" "));
  // Open at the slide in view, then follow it.
  useLayoutEffect(() => {
    refs.current[current]?.scrollIntoView({ block: arrived.current ? "nearest" : "center", behavior: arrived.current && !calm() ? "smooth" : "auto" });
    arrived.current = true;
  }, [current]);
  return (
    <div ref={list} className="relative flex flex-col gap-10 pb-4">
      {units.map((u, k) => (
        <div key={u.key} data-glide={u.key} className="flex flex-col gap-10">
          {deck.slides.slice(u.from, u.from + u.count).map((sl, part) => {
            const i = u.from + part;
            return (
              <div key={part} ref={(el) => void (refs.current[i] = el)} className="flex scroll-my-4 flex-col gap-2.5">
                <div className="flex items-center gap-2 text-xs">
                  <span className={cn("font-mono transition-colors", i === current ? "text-blue-400" : "text-muted-foreground")}>{slideNumber(i)}</span>
                  <span className="flex-1 truncate text-foreground/85">{slideLabel(sl, i)}</span>
                  {(sl.parts ?? 1) > 1 && <span className="rounded bg-card px-1.5 text-[10px] text-muted-foreground" title="Too long for one slide, so it continues on the next. Add <!-- split: false --> to keep it on one slide.">part {(sl.part ?? 0) + 1} of {sl.parts}</span>}
                  {sl.imported && <span className="rounded bg-card px-1.5 text-[10px] text-muted-foreground">⎘ {sl.imported}</span>}
                  {sl.notes.trim() && (
                    <span className="flex items-center gap-1 text-pink-400">
                      <Icon name="note" /> Notes
                    </span>
                  )}
                  <SlideActions i={i} up={units[k - 1]?.from} down={units[k + 1]?.from} />
                </div>
                <div {...slideDrop(i)} data-current-slide={i === current || undefined} className={cn("rounded-[14px] ring-offset-4 ring-offset-background transition-shadow duration-200", i === current && "ring-2 ring-blue-500")}>
                  <SlideView slide={sl} index={i} total={deck.slides.length} look={look} opts={opts} />
                </div>
                {sl.notes.trim() && <p className="rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">{sl.notes}</p>}
              </div>
            );
          })}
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
  // Another slide comes in with its own transition; editing this one doesn't replay it.
  const units = useSlideUnits();
  const unit = units.findLast((u) => u.from <= i);
  if (!sl || !unit) return null;
  const parts = sl.parts ?? 1;
  // The note (two lines on phones) when there is one.
  const chrome = parts > 1 ? 52 : 0;
  return (
    // As wide as the pane, but no taller than fits with everything around the slide.
    <div className="mx-auto flex min-h-full flex-col justify-center gap-3" style={{ width: `calc(max(280px, min(100cqw, (100cqh - ${chrome}px) * ${look.aspect})) * ${zoom / 100})` }}>
      <SlideStage
        id={`${seed} ${unit.key} ${i - unit.from}`} place={i} transition={sl.dir.transition || options.transition} data-current-slide {...slideDrop(i)} className="rounded-lg shadow-xl ring-1 shadow-black/30 ring-border"
        before={deck.slides[i - 1] ? <SlideView slide={deck.slides[i - 1]} index={i - 1} total={deck.slides.length} look={look} /> : null}
      >
        <SlideView slide={sl} index={i} total={deck.slides.length} look={look} opts={opts} />
      </SlideStage>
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
  const comments = useComments((s) => s.author !== null);
  const all = (sl?.parts ?? 1) > 1 ? ` (all ${sl!.parts} parts)` : "";
  if (!sl) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label="Slide actions" title="Slide actions" className={TOOL}>
        <Icon name="dots-three" className="text-lg" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        {comments && (
          <DropdownMenuItem onClick={() => startComment({ slide: sl.startLine })}>
            <Icon name="chat-circle-text" /> Comment on this slide
          </DropdownMenuItem>
        )}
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
function History() {
  const { past, future, undo, redo } = useHistory();
  return (
    <>
      <button type="button" aria-label="Undo" title="Undo (⌘Z)" disabled={!past.length} onClick={undo} className={TOOL}>
        <Icon name="arrow-u-up-left" />
      </button>
      <button type="button" aria-label="Redo" title="Redo (⇧⌘Z)" disabled={!future.length} onClick={redo} className={cn(TOOL, "hidden @[26rem]/ph:grid")}>
        <Icon name="arrow-u-up-right" />
      </button>
    </>
  );
}

/** Without the Markdown beside it, slides and blocks are added from here. */
function AddTools() {
  const openModal = useUi((s) => s.openModal);
  const label = "hidden @[46rem]/ph:inline";
  const cls = "flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2 text-[13px] text-foreground/85 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring";
  return (
    <>
      <button type="button" aria-label="Slide" title="Add a slide after this one" onClick={() => openModal("newSlide")} className={cls}>
        <Icon name="plus" /> <span className={label}>Slide</span>
      </button>
      <button
        type="button" data-keep-chosen aria-label="Insert" title="Insert cards, a table, a chart …" className={cls}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          useEditor.getState().set({ insertOpen: true, insertAt: { x: r.left, y: r.bottom + 6 }, insertInto: insertPlace() });
        }}
      >
        <Icon name="plus-square" /> <span className={label}>Insert</span>
      </button>
    </>
  );
}

/** Opens what the team said about the slides, with how much of it is open. */
function CommentsButton() {
  const on = useUi((s) => s.commentsOpen);
  const offered = useComments((s) => s.author !== null);
  const n = useThreads().filter((t) => !t.done).length;
  if (!offered) return null;
  return (
    <button type="button" aria-pressed={on} aria-label={`Comments${n ? ` (${n} open)` : ""}`} title="Comments of your team on the slides" onClick={() => useUi.getState().set({ commentsOpen: !on })} className={cn("flex h-8 shrink-0 items-center gap-1 rounded-md px-2 text-[13px] text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring", on && "bg-accent text-foreground", !n && "hidden @[26rem]/ph:flex")}>
      <Icon name="chat-circle-text" className="text-base" />
      {n > 0 && <span className="tabular-nums">{n}</span>}
    </button>
  );
}

function PreviewHeader({ alone }: { alone: boolean }) {
  const { deck, current } = useDeck();
  const actions = useDeckActions();
  const { pagesOn, slideZoom, customOpen, partsOpen, set } = useUi();
  const full = useFullscreen();
  const { ownActions, sourceElsewhere } = useStudioHost();
  const n = deck.slides.length;
  const i = Math.min(current, n - 1);
  const go = (k: number) => deck.slides[k] && actions.jumpToSlide(k);
  return (
    <div role="toolbar" aria-label="Slides" className="@container/ph grid h-12 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2 border-b border-border px-2">
      <div className="flex min-w-0 items-center">
      {alone && ownActions && <AddTools />}
      <button type="button" aria-pressed={customOpen} aria-label="Design" title="Design: theme, fonts, backgrounds and motion" onClick={() => set({ customOpen: !customOpen })} className={cn("flex h-8 items-center gap-1.5 justify-self-start rounded-md px-2 text-[13px] text-muted-foreground hover:bg-accent hover:text-foreground", customOpen && "bg-accent text-foreground")}>
        <Icon name="paint-brush" className="text-base" />
        <span className="hidden @[34rem]/ph:inline">Design</span>
      </button>
      {!sourceElsewhere && (
        <button type="button" data-keep-chosen aria-pressed={partsOpen} aria-label="Elements" title="Elements to drag onto the slide" onClick={() => set({ partsOpen: !partsOpen })} className={cn("flex h-8 items-center gap-1.5 rounded-md px-2 text-[13px] text-muted-foreground hover:bg-accent hover:text-foreground", partsOpen && "bg-accent text-foreground")}>
          <Icon name="shapes" className="text-base" />
          <span className="hidden @[38rem]/ph:inline">Elements</span>
        </button>
      )}
      {!sourceElsewhere && <History />}
      </div>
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
        <CommentsButton />
        {pagesOn && <SizeMenu label="Slide size" value={slideZoom} sizes={ZOOMS} names={{ 100: "Fit" }} onChange={(v) => set({ slideZoom: v })} className="hidden h-8 items-center gap-1.5 rounded-md px-2 text-[13px] text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring @[26rem]/ph:flex" />}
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
  const one = useUi((s) => s.pagesOn);
  const pane = useRef<HTMLDivElement>(null);
  // Switching Pages: the current slide grows or shrinks into its new place, the others fade in.
  useLayoutEffect(() => {
    const from = takeSwitchedFrom();
    const now = pane.current?.querySelector<HTMLElement>("[data-current-slide]");
    if (from && now) morph(now, from);
  }, [one]);
  return (
    <div className={cn("flex min-h-0 min-w-0 flex-1 flex-col bg-muted/40", !grow && "border-l border-border")} style={grow ? { flexGrow: grow } : undefined}>
      <PreviewHeader alone={!grow} />
      <div ref={pane} data-preview-pane className="min-h-0 flex-1 overflow-auto px-5 py-4 [container-type:size]">{one ? <FocusSlide /> : <AllSlides />}</div>
    </div>
  );
}
