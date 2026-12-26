"use client";

import { notesText } from "@/domain/deck/speech";
import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { useDeck } from "@/app-shell/deck-context";
import { Icon } from "@/components/common/icon";
import { SlideView } from "@/components/slide/slide-view";
import { thumbLook } from "@/domain/deck/look";
import { slideNumber } from "@/domain/deck/paginate";
import { clickCount, codeLines, slideLabel } from "@/domain/deck/queries";
import type { Command } from "@/domain/remote/messages";
import { timerOf } from "@/features/present/time";
import { cn } from "@/lib/utils";
import type { Now } from "./remote-page";

const NOTES_SIZE = ["text-[17px]", "text-[21px]", "text-[26px]"];
const POINT_EVERY_MS = 50;
const SWIPE = 45;

interface Props {
  name: string;
  now: Now;
  notes: boolean;
  online: boolean;
  send: (c: Command) => void;
}

/** The remote itself: what is on the screen, what comes next, the notes, and large buttons at the thumb. */
export function RemoteControls({ name, now, notes: showNotes, online, send }: Props) {
  const { deck, look, options } = useDeck();
  const [laser, setLaser] = useState(false);
  const [grid, setGrid] = useState(false);
  const [size, setSize] = useState(0);
  const n = deck.slides.length;
  const i = Math.min(now.index, n - 1);
  const slide = deck.slides[i];
  const next = deck.slides[i + 1];
  const clicks = clickCount(slide, options);
  const small = useMemo(() => thumbLook(look), [look]);
  const opts = useMemo(() => ({ seed: i, clicks: clicks ? now.click : null, codeStep: now.click, prevCode: codeLines(deck.slides[i - 1]) }), [i, clicks, now.click, deck.slides]);
  const notesRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // In braces: scrolling returns a promise in newer browsers, which React would take for a clean-up.
    notesRef.current?.scrollTo(0, 0);
  }, [i]);
  if (!slide) return null;

  const first = i === 0 && now.click === 0;
  const last = !next && now.click >= clicks;
  const tap = (c: Command) => {
    navigator.vibrate?.(12);
    send(c);
  };
  const notes = notesText(slide.notes);

  return (
    <div className="flex h-dvh touch-manipulation flex-col overflow-hidden bg-zinc-950 pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] text-zinc-50 select-none">
      <header className="flex h-12 shrink-0 items-center gap-2.5 px-4 sideways:h-9">
        <span aria-hidden className={cn("size-2 shrink-0 rounded-full", online ? "bg-green-400" : "animate-pulse bg-amber-400")} />
        <span role="status" className={cn("min-w-0 flex-1 truncate text-sm", online ? "text-zinc-400" : "text-amber-300")}>
          {online ? name : "Reconnecting…"}
        </span>
        <Clock now={now} onRestart={() => tap({ do: "timer" })} />
        <span className="font-mono text-sm text-zinc-400">
          {i + 1}/{n}
        </span>
      </header>

      <div className="flex min-h-0 flex-1 flex-col sideways:flex-row">
        <div className="flex shrink-0 flex-col gap-2.5 px-4 sideways:w-[46%] sideways:pb-3">
          <TouchSlide laser={laser} send={send} tap={tap}>
            <div className="[&_*]:pointer-events-none">
              <SlideView slide={slide} index={i} total={n} look={look} opts={opts} />
            </div>
            {now.black && (
              <div className="absolute inset-0 grid place-items-center rounded-lg bg-black/85 text-sm text-zinc-300">
                <span className="flex items-center gap-2">
                  <Icon name="moon" /> The screen is black
                </span>
              </div>
            )}
          </TouchSlide>
          <div className="flex items-center gap-3 pb-3 sideways:pb-0">
            {next && (
              <div className="w-20 shrink-0">
                <SlideView slide={next} index={i + 1} total={n} look={small} />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="text-[11px] text-zinc-500">{clicks > now.click ? `${clicks - now.click} more to show here, then` : next ? "Next" : "This is the last slide"}</div>
              <div className="truncate text-sm text-zinc-200">{next ? slideLabel(next, i + 1) : ""}</div>
            </div>
          </div>
        </div>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div ref={notesRef} role="region" aria-label="Speaker notes" className={cn("mx-4 min-h-0 flex-1 overflow-y-auto border-t border-zinc-800 py-3 leading-relaxed whitespace-pre-wrap select-text sideways:border-t-0 sideways:py-0", notes ? NOTES_SIZE[size] : "text-sm text-zinc-500")}>
            {showNotes ? notes || "No notes for this slide." : "The notes are not part of this link."}
          </div>
          <div role="toolbar" aria-label="Tools" className="grid shrink-0 grid-cols-4 gap-2 px-4 pt-2">
            <ToolButton icon="cursor-click" label="Laser" on={laser} onClick={() => setLaser(!laser)} />
            <ToolButton icon="moon" label="Black" on={now.black} disabled={!online} onClick={() => tap({ do: "black" })} />
            <ToolButton icon="squares-four" label="Slides" onClick={() => setGrid(true)} />
            <ToolButton icon="text-aa" label="Text size" onClick={() => setSize((size + 1) % NOTES_SIZE.length)} />
          </div>
          <div className="flex shrink-0 gap-2 p-4 pt-2 sideways:pb-3">
            <button
              type="button"
              disabled={!online || first}
              onClick={() => tap({ do: "prev" })}
              className="flex h-20 flex-1 items-center justify-center gap-1.5 rounded-2xl bg-zinc-800 text-base font-medium active:bg-zinc-700 disabled:opacity-35 sideways:h-16"
            >
              <Icon name="caret-left" /> Back
            </button>
            <button
              type="button"
              disabled={!online || last}
              onClick={() => tap({ do: "next" })}
              className="flex h-20 flex-[2] items-center justify-center gap-1.5 rounded-2xl bg-blue-600 text-lg font-semibold active:bg-blue-500 disabled:opacity-35 sideways:h-16"
            >
              Next <Icon name="caret-right" />
            </button>
          </div>
        </div>
      </div>

      {grid && (
        <div role="dialog" aria-label="All slides" className="fixed inset-0 z-10 flex flex-col bg-zinc-950 pt-[env(safe-area-inset-top)]">
          <div className="flex h-14 shrink-0 items-center justify-between px-4">
            <span className="text-base font-semibold">Go to a slide</span>
            <button type="button" aria-label="Close" onClick={() => setGrid(false)} className="grid size-11 place-items-center rounded-full text-lg text-zinc-300 active:bg-zinc-800">
              <Icon name="x" />
            </button>
          </div>
          <div className="grid min-h-0 flex-1 grid-cols-2 content-start gap-4 overflow-y-auto p-4 pt-1 sideways:grid-cols-4">
            {deck.slides.map((s, k) => (
              <button
                key={k}
                ref={k === i ? (el) => void el?.scrollIntoView({ block: "center" }) : undefined}
                type="button"
                disabled={!online}
                aria-current={k === i || undefined}
                onClick={() => {
                  tap({ do: "goto", index: k });
                  setGrid(false);
                }}
                className="flex min-w-0 flex-col gap-1.5 text-left"
              >
                <div className={cn("w-full rounded-lg", k === i ? "ring-2 ring-blue-500" : "ring-1 ring-zinc-800")}>
                  <SlideView slide={s} index={k} total={n} look={small} />
                </div>
                <span className="w-full truncate text-xs text-zinc-400">
                  <span className="font-mono text-zinc-500">{slideNumber(k)}</span> {slideLabel(s, k)}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ToolButton({ icon, label, on, disabled, onClick }: { icon: string; label: string; on?: boolean; disabled?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={disabled}
      onClick={onClick}
      className={cn("flex h-14 flex-col items-center justify-center gap-1 rounded-xl text-[11px] disabled:opacity-35 sideways:h-12", on ? "bg-blue-500/20 text-blue-200 ring-1 ring-blue-500" : "bg-zinc-900 text-zinc-300 active:bg-zinc-800")}
    >
      <Icon name={icon} className="text-lg leading-none" />
      {label}
    </button>
  );
}

/** The presenter's clock. Restarting takes a second tap, so it doesn't happen by accident. */
function Clock({ now, onRestart }: { now: Now; onRestart: () => void }) {
  const [time, setTime] = useState(() => Date.now());
  const [sure, setSure] = useState(false);
  useEffect(() => {
    const t = setInterval(() => setTime(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!sure) return;
    const t = setTimeout(() => setSure(false), 3000);
    return () => clearTimeout(t);
  }, [sure]);
  const clock = timerOf(Math.max(0, Math.floor((time - now.startedAt) / 1000)), now.limitMin);
  return (
    <button
      type="button"
      onClick={() => {
        if (sure) onRestart();
        setSure(!sure);
      }}
      className={cn("h-9 rounded-lg px-2.5 font-mono text-base font-semibold", sure ? "bg-zinc-50 font-sans text-sm text-zinc-950" : "active:bg-zinc-800")}
      style={{ color: now.limitMin && !sure ? clock.color : undefined }}
    >
      {sure ? "Restart clock?" : clock.label}
    </button>
  );
}

/** The slide on the phone: swipe it to change slides, or draw on it to point. */
function TouchSlide({ laser, send, tap, children }: { laser: boolean; send: (c: Command) => void; tap: (c: Command) => void; children: React.ReactNode }) {
  const start = useRef<{ x: number; y: number } | null>(null);
  const sent = useRef(0);
  const [at, setAt] = useState<[number, number] | null>(null);

  // Held still, it is still pointing; and the last place always arrives.
  useEffect(() => {
    if (!at) return;
    const now = () => {
      sent.current = Date.now();
      send({ do: "point", at });
    };
    const soon = setTimeout(now, Math.max(0, POINT_EVERY_MS - (Date.now() - sent.current)));
    const still = setInterval(now, 1000);
    return () => {
      clearTimeout(soon);
      clearInterval(still);
    };
  }, [at, send]);

  const place = (e: PointerEvent<HTMLDivElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    const part = (v: number, from: number, size: number) => Math.round(Math.max(0, Math.min(100, ((v - from) / size) * 100)) * 10) / 10;
    return [part(e.clientX, r.left, r.width), part(e.clientY, r.top, r.height)];
  };
  const stop = () => {
    start.current = null;
    if (!at) return;
    setAt(null);
    send({ do: "point" });
  };
  return (
    <div
      aria-label={laser ? "Slide. Move your finger on it to point." : "Slide. Swipe to change slides."}
      role="img"
      className={cn("relative", laser ? "touch-none rounded-lg ring-2 ring-red-500/70" : "touch-pan-y")}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        start.current = { x: e.clientX, y: e.clientY };
        if (laser) setAt(place(e));
      }}
      onPointerMove={(e) => laser && start.current && setAt(place(e))}
      onPointerUp={(e) => {
        const from = start.current;
        const [dx, dy] = from ? [e.clientX - from.x, e.clientY - from.y] : [0, 0];
        if (!laser && Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(dy) * 1.5) tap({ do: dx < 0 ? "next" : "prev" });
        stop();
      }}
      onPointerCancel={stop}
    >
      {children}
      {at && <span className="pointer-events-none absolute size-4 -translate-1/2 rounded-full bg-red-500 shadow-[0_0_16px_6px_rgba(239,68,68,.5)]" style={{ left: `${at[0]}%`, top: `${at[1]}%` }} />}
      {laser && !at && <span className="pointer-events-none absolute inset-x-0 bottom-2 text-center text-xs font-medium text-white [text-shadow:0_1px_3px_#000]">Move your finger here to point</span>}
    </div>
  );
}
