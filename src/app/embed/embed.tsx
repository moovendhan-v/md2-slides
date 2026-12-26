"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { DeckProvider, useDeck } from "@/app-shell/deck-context";
import { SlideView } from "@/components/slide/slide-view";
import { TooltipProvider } from "@/components/ui/tooltip";
import { scriptOf } from "@/domain/deck/speech";
import { slideLabel } from "@/domain/deck/queries";
import { EngineProvider } from "@/engine/provider";
import { Presenter } from "@/features/present/presenter";
import { hearHost, tell, useHost } from "@/features/present/voice/host";
import { usePrepared } from "@/features/present/voice/use-prepared";
import { usePresenterKeys } from "@/hooks/use-presenter-keys";
import { useViewportWidth } from "@/hooks/use-viewport-width";
import { seedDeck } from "@/player/seed";
import { useVoice } from "@/stores/voice";
import { usePresent } from "@/stores/present";

/**
 * The page around it sends `{ type: "md2magic:show", md, mode: "view" | "present", index?, dark }` once it has heard
 * `md2magic:ready`. It hears `{ type: "md2magic:size", height }`, `{ type: "md2magic:open", index }` when a slide is
 * clicked, `md2magic:shown` when the presenter is on the screen, and `md2magic:close` when presenting ends.
 *
 * With `{ type: "md2magic:voice", voice, play?, brief? }` that page makes the voices: it hears `md2magic:say` with
 * `{ id, text, voice }`, and answers `{ type: "md2magic:said", id, audio }`. With `play`, the deck is part of a tour:
 * it reads itself aloud, and says `md2magic:played` at the end. An empty frame answers
 * `{ type: "md2magic:lines", id, md, brief }`, what a tour would say, with `{ type: "md2magic:lines", id, lines }`.
 */
interface Show {
  md: string;
  name: string;
  present: boolean;
  index: number;
  dark: boolean;
}

interface Ask {
  id: unknown;
  md: string;
  brief: boolean;
  n: number;
}
let asked = 0;
const open = (md: string, name: string) => seedDeck({ v: 1, md, path: "deck.md", name, created: 0, opts: { notes: true, download: false, present: false } });

export function Embed() {
  const [show, setShow] = useState<Show | null>(null);
  /** One after the other: there is one open deck in a page. */
  const [asks, setAsks] = useState<Ask[]>([]);
  const ask = show ? undefined : asks[0];
  useEffect(() => {
    if (ask) open(ask.md, "Slides");
  }, [ask]);
  useEffect(() => {
    const hear = (e: MessageEvent) => {
      if (e.source !== window.parent || hearHost(e.data)) return;
      if (e.data?.type === "md2magic:lines" && typeof e.data.md === "string") return setAsks((all) => [...all, { id: e.data.id, md: e.data.md, brief: e.data.brief === true, n: ++asked }]);
      if (e.data?.type !== "md2magic:show" || typeof e.data.md !== "string") return;
      const { md, name, mode, index, dark } = e.data;
      const title = typeof name === "string" && name ? name : "Slides";
      open(md, title);
      setShow({ md, name: title, present: mode === "present", index: Number.isInteger(index) ? index : 0, dark: !!dark });
    };
    window.addEventListener("message", hear);
    tell("ready");
    return () => window.removeEventListener("message", hear);
  }, []);
  if (ask) {
    return (
      <EngineProvider fallback={null}>
        <DeckProvider key={ask.n}><Script ask={ask} onDone={() => setAsks((all) => all.filter((a) => a !== ask))} /></DeckProvider>
      </EngineProvider>
    );
  }
  if (!show) return null;
  return (
    <TooltipProvider delayDuration={300}>
      <EngineProvider fallback={null}>
        <DeckProvider>{show.present ? <Full start={show.index} /> : <Slides dark={show.dark} />}</DeckProvider>
      </EngineProvider>
    </TooltipProvider>
  );
}

/** Tells the page what a tour says about a deck. */
function Script({ ask, onDone }: { ask: Ask; onDone(): void }) {
  const { deck, options, src } = useDeck();
  const notes = useVoice((s) => s.notes);
  const done = useEffectEvent(onDone);
  useEffect(() => {
    // The one before is open until this one is.
    if (src !== ask.md) return;
    tell("lines", { id: ask.id, lines: scriptOf(deck.slides, options, notes, ask.brief).flatMap((lines) => lines.map((l) => l.text)).filter(Boolean) });
    done();
  }, [ask, src, deck, options, notes]);
  return null;
}

function Slides({ dark }: { dark: boolean }) {
  const { deck, look } = useDeck();
  usePrepared(true);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const watch = new ResizeObserver(() => tell("size", { height: Math.ceil(el.getBoundingClientRect().height) }));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  // The frame can be a fraction of a pixel taller than the slides.
  useEffect(() => {
    document.documentElement.style.background = document.body.style.background = dark ? "#09090b" : "#fff";
  }, [dark]);
  const total = deck.slides.length;
  return (
    <div ref={root} className={dark ? "bg-zinc-950" : "bg-white"}>
      <ol aria-label="Slides" className={`grid gap-3 p-3 sm:gap-4 sm:p-4 ${total > 1 ? "grid-cols-2" : ""} ${total > 2 ? "md:grid-cols-3" : ""}`}>
        {deck.slides.map((s, i) => (
          <li key={i} className="min-w-0">
            <button type="button" aria-label={`Present from slide ${i + 1}: ${slideLabel(s, i)}`} onClick={() => tell("open", { index: i })} className="block w-full cursor-pointer rounded-lg text-left ring-offset-2 ring-offset-transparent outline-none hover:ring-2 hover:ring-blue-500/60 focus-visible:ring-2 focus-visible:ring-blue-500">
              <span inert className="block"><SlideView slide={s} index={i} total={total} look={look} /></span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Full({ start }: { start: number }) {
  const { deck } = useDeck();
  const active = usePresent((s) => s.active);
  const count = deck.slides.length;
  const play = useHost((s) => s.play);
  useViewportWidth();
  usePresenterKeys();
  useEffect(() => {
    usePresent.getState().start(Math.max(0, Math.min(start, count - 1)));
    if (useHost.getState().play !== undefined) usePresent.getState().set({ aloud: true, slideOnly: true });
    return usePresent.subscribe((s, before) => {
      if (before.active && !s.active) tell("close");
    });
    // The deck does not change while it is presented.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (active && play !== undefined) usePresent.getState().set({ speaking: play });
  }, [active, play]);
  useEffect(() => {
    if (!active) return;
    // The frame after the next one: by then this one is painted.
    let frame = requestAnimationFrame(() => (frame = requestAnimationFrame(() => tell("shown"))));
    return () => cancelAnimationFrame(frame);
  }, [active]);
  return active ? <Presenter mode={{ notes: true, share: false, natural: true }} /> : null;
}
