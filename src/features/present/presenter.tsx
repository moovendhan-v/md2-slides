"use client";

import { useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { codeLines, clickCount } from "@/domain/deck/queries";
import { thumbLook } from "@/domain/deck/look";
import { slideNumber } from "@/domain/deck/paginate";
import { useDeck } from "@/app-shell/deck-context";
import { SlideStage } from "@/components/slide/slide-stage";
import { SlideView } from "@/components/slide/slide-view";
import type { SlideRenderOptions } from "@/components/slide/render-context";
import { cn } from "@/lib/utils";
import { usePresent } from "@/stores/present";
import { InkCanvas } from "./ink-canvas";
import { ReadAloud } from "./read-aloud";
import { useHost } from "./voice/host";
import { OverviewGrid } from "./overview-grid";
import { PresenterSide } from "./presenter-side";
import { PresenterToolbar } from "./presenter-toolbar";

/** What a read-only viewer (share link, HTML export) may use. */
export interface PresenterMode {
  notes: boolean;
  share: boolean;
  /** Up-next / notes column (off for the audience window when a speaker window is open). */
  side?: boolean;
  /** The "Phone" button (features/remote): only on the site, which has the relay it needs. */
  phone?: ComponentType<{ notes: boolean }>;
  /** The natural voices: only on the site, which has the files they need. */
  natural?: boolean;
}

/** True for a moment after the mouse moved. */
function useMouseAwake(on: boolean) {
  const [awake, setAwake] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    if (!on) return;
    const move = () => {
      setAwake(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setAwake(false), 2000);
    };
    window.addEventListener("pointermove", move);
    return () => {
      window.removeEventListener("pointermove", move);
      clearTimeout(timer.current);
      setAwake(false);
    };
  }, [on]);
  return awake;
}

/** Full-screen presenter view: current slide, next slide, notes, timer, tools. */
export function Presenter({ mode = { notes: true, share: true }, onCheck }: { mode?: PresenterMode; onCheck?: SlideRenderOptions["onCheck"] }) {
  const { deck, look, options } = useDeck();
  const p = usePresent();
  const stage = useRef<HTMLDivElement>(null);
  const [laserAt, setLaserAt] = useState<{ x: number; y: number } | null>(null);
  const n = deck.slides.length;
  const i = Math.min(p.index, n - 1);
  const sl = deck.slides[i];
  const tr = sl?.dir.transition || options.transition;
  const opts = useMemo(
    () => ({ animate: true, seed: i, clicks: clickCount(sl, options) ? p.click : null, codeStep: p.click, prevCode: codeLines(deck.slides[i - 1]), links: true, onCheck }),
    [i, sl, options, p.click, deck.slides, onCheck],
  );
  const stripLook = useMemo(() => thumbLook(look), [look]);
  const only = p.slideOnly;
  /** Md2Magic shows it on the way through a file, and has the buttons. */
  const tour = useHost((s) => s.play !== undefined);
  const awake = useMouseAwake(only);
  // Edge to edge, without the rounded corners.
  const mainLook = useMemo(() => (only ? { ...look, radius: "0" } : look), [look, only]);
  if (!sl) return null;
  const fit = p.zoom === "fit";
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black text-zinc-50">
      {/* Stays while hidden: the phone's connection lives in it. */}
      <div className={cn(tour && "hidden", only && "absolute inset-x-0 top-0 z-20 bg-black/85 transition-opacity duration-200 focus-within:opacity-100", only && !awake && "opacity-0")}>
        <PresenterToolbar index={i} total={n} mode={mode} />
      </div>
      <div className={cn("flex min-h-0 flex-1", !only && "gap-4 px-4 pb-4")}>
        <div className={cn("relative flex min-w-0 flex-1 overflow-auto", fit ? "items-center justify-center" : "items-start justify-start")}>
          <div
            ref={stage}
            className="relative"
            style={{ width: fit ? `min(100%, calc((100vh - ${(only ? 0 : p.strip ? 230 : 90) + (p.aloud && !only ? 64 : 0)}px) * 1.7778))` : p.zoom, cursor: p.laser || (only && !awake) ? "none" : "default" }}
            onMouseMove={(e) => {
              if (!p.laser) return;
              const r = e.currentTarget.getBoundingClientRect();
              setLaserAt({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
            }}
            onMouseLeave={() => setLaserAt(null)}
          >
            <SlideStage id={`${i}`} place={i} transition={tr}>
              <SlideView slide={sl} index={i} total={n} look={mainLook} opts={opts} />
            </SlideStage>
            <InkCanvas />
            {p.laser && laserAt && (
              <span className="pointer-events-none absolute size-3.5 -translate-1/2 rounded-full bg-red-500" style={{ left: `${laserAt.x}%`, top: `${laserAt.y}%`, animation: "laser 1.2s ease-in-out infinite" }} />
            )}
            {p.pointer && (
              <span
                data-phone-pointer
                className="pointer-events-none absolute size-4 -translate-1/2 rounded-full bg-red-500 transition-[left,top] duration-75 ease-linear"
                style={{ left: `${p.pointer.x}%`, top: `${p.pointer.y}%`, animation: "laser 1.2s ease-in-out infinite" }}
              />
            )}
            {p.black && <div className="absolute inset-0 rounded-[inherit] bg-black" />}
          </div>
        </div>
        {mode.side !== false && !only && <PresenterSide index={i} notes={mode.notes} />}
      </div>
      {p.aloud && (
        <div className={cn(tour && "hidden", only && "absolute inset-x-0 bottom-0 z-20 bg-black/85 pt-3 transition-opacity duration-200 focus-within:opacity-100", only && !awake && "opacity-0")}>
          <ReadAloud index={i} stage={stage} notes={mode.notes} natural={!!mode.natural} />
        </div>
      )}
      {p.strip && !only && (
        <div className="flex h-28 shrink-0 gap-3 overflow-x-auto border-t border-zinc-900 px-4 py-2">
          {deck.slides.map((s, k) => (
            <button key={k} type="button" onClick={() => p.goTo(k)} className="flex w-36 shrink-0 flex-col gap-1" style={{ opacity: k === i ? 1 : 0.6 }}>
              <div className={cn("rounded-md", k === i ? "ring-2 ring-blue-500" : "ring-1 ring-zinc-800")}>
                <SlideView slide={s} index={k} total={n} look={stripLook} />
              </div>
              <span className="font-mono text-[10px] text-zinc-500">{slideNumber(k)}</span>
            </button>
          ))}
        </div>
      )}
      {p.overview && <OverviewGrid current={i} />}
    </div>
  );
}
