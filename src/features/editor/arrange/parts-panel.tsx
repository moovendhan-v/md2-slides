"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BLOCK_SNIPPETS, type Snippet } from "@/data";
import type { Slide } from "@/engine/types";
import { thumbLook, type Look } from "@/domain/deck/look";
import { searchSnippets } from "@/domain/deck/snippet-search";
import { useDeck } from "@/app-shell/deck-context";
import { Icon } from "@/components/common/icon";
import { SlideView } from "@/components/slide/slide-view";
import { useEngine } from "@/engine/provider";
import { useBlockActions } from "@/hooks/use-block-actions";
import { cn } from "@/lib/utils";
import { useInline } from "@/stores/inline";
import { useUi } from "@/stores/ui";
import { pressToDrag } from "./drag";

/** One block each: what makes columns or a slide of its own is not something to put between others. */
const PARTS = BLOCK_SNIPPETS.filter((s) => s.cat !== "Layout" && !/^(\|\|\||<!--|#{1,2}\s|\^\s|---)/m.test(s.md));
const FIRST = ["Text", "Media", "Cards", "Lists", "Data", "Charts", "Diagram", "Code", "Architecture", "Mermaid", "Animation"];
const GROUPS = [...new Set([...FIRST, ...PARTS.map((s) => s.cat)])].map((cat) => ({ cat, parts: PARTS.filter((s) => s.cat === cat) })).filter((g) => g.parts.length);
/** Drawn by large libraries, or from a file: they show their icon. */
const plain = (s: Snippet) => s.cat === "Mermaid" || s.cat === "Animation" || /^```|\bfile=|^:::math|\]\(\)/m.test(s.md);

/** “Cards · grid” is “Grid” among the cards. */
function name(p: Snippet, cat: string) {
  const own = p.label.replace(`${cat} · `, "");
  return own[0].toUpperCase() + own.slice(1);
}

/** How the block looks in this deck, drawn once it is scrolled to. */
function Preview({ part, look }: { part: Snippet; look: Look }) {
  const engine = useEngine();
  const box = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el || seen) return;
    const watch = new IntersectionObserver((all) => all.some((e) => e.isIntersecting) && setSeen(true), { rootMargin: "200px" });
    watch.observe(el);
    return () => watch.disconnect();
  }, [seen]);
  const slide = useMemo<Slide | undefined>(() => {
    if (!seen || plain(part)) return undefined;
    const s = engine.parse(`# .\n<!-- pad: 5; zoom: 1.8 -->\n.\n\n${part.md}`).slides[0];
    return s && { ...s, title: "", body: "" };
  }, [seen, part, engine]);
  return (
    <div ref={box} aria-hidden inert className="pointer-events-none grid aspect-video w-full place-items-center overflow-hidden rounded-md bg-muted/60 ring-1 ring-border">
      {slide ? <SlideView slide={slide} index={0} total={1} look={look} /> : <Icon name={part.icon} className="text-2xl text-muted-foreground" />}
    </div>
  );
}

/** Everything that can be put on a slide, to drag there or click. No syntax to remember: the Markdown is written for you. */
export function PartsPanel({ overlay }: { overlay: boolean }) {
  const { deck, current, look } = useDeck();
  const { put } = useBlockActions();
  const [query, setQuery] = useState("");
  const small = useMemo(() => ({ ...thumbLook(look), nums: false, footer: "", logo: "", bar: false }), [look]);
  const groups = useMemo(() => (query.trim() ? [{ cat: "Results", parts: searchSnippets(PARTS, query).map((i) => PARTS[i]) }] : GROUPS), [query]);
  const close = () => useUi.getState().set({ partsOpen: false });
  /** Below what is chosen, or at the end of the slide. */
  const add = (md: string) => {
    const slide = deck.slides[current];
    if (!slide || slide.imported) return;
    const { chosen } = useInline.getState();
    const b = slide.groups.flat().find((x) => !chosen?.part && (x.source ?? x).line === chosen?.line);
    const target = b && (b.source ?? b);
    put(md, target ? { line: target.line, side: "after" } : { slide: slide.startLine }, target);
    if (overlay) close();
  };
  return (
    <aside data-keep-chosen aria-label="Elements" className={cn("ui-from-right flex w-[300px] shrink-0 flex-col border-l border-border bg-background select-none", overlay && "absolute inset-y-0 right-0 z-30 shadow-[0_0_0_9999px_rgba(0,0,0,.5)]")}>
      <div className="flex h-11 shrink-0 items-center justify-between border-b border-border pr-2 pl-3">
        <span className="text-[13px] font-semibold">Elements</span>
        <button type="button" onClick={close} className="grid size-7 place-items-center rounded-md text-base text-muted-foreground hover:bg-accent hover:text-foreground" aria-label="Close elements">
          <Icon name="x" />
        </button>
      </div>
      <div className="flex shrink-0 flex-col gap-2 border-b border-border p-3">
        <label className="flex h-9 items-center gap-2 rounded-md border border-border px-2.5 focus-within:ring-2 focus-within:ring-ring">
          <Icon name="magnifying-glass" className="text-muted-foreground" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search elements" aria-label="Search elements" className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-muted-foreground" />
        </label>
        <p className="text-xs leading-relaxed text-muted-foreground">{overlay ? "Tap one to add it to the slide." : "Drag onto the slide, or click to add. Drop it at the side of a block for a new column."}</p>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-3 pb-10">
        {groups.map((g) => (
          <section key={g.cat} className="flex flex-col gap-2">
            <h3 className="text-xs font-medium text-muted-foreground">{g.cat}</h3>
            {!g.parts.length && <p className="text-[13px]">Nothing is called “{query}”.</p>}
            <div className="grid grid-cols-2 gap-2">
              {g.parts.map((p) => (
                <button
                  key={p.label} type="button" title={p.label} aria-label={p.label}
                  onPointerDown={(e) => e.pointerType !== "touch" && pressToDrag(e.nativeEvent, { label: p.label, icon: p.icon }, (d) => put(p.md, d.place, d.target))}
                  onClick={() => add(p.md)}
                  className="flex min-w-0 cursor-grab flex-col gap-1.5 rounded-lg p-1.5 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"
                >
                  <Preview part={p} look={small} />
                  <span className="truncate text-xs text-foreground/85">{name(p, g.cat)}</span>
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </aside>
  );
}
