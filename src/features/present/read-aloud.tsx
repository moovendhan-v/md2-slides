"use client";

import { useEffect, useEffectEvent, useMemo, useState, type RefObject } from "react";
import { useDeck } from "@/app-shell/deck-context";
import { Icon } from "@/components/common/icon";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { shortOf, speechOf, type Line } from "@/domain/deck/speech";
import { cn } from "@/lib/utils";
import { usePresent } from "@/stores/present";
import { FULL_VOICES, QUICK_VOICES, useVoice, type Stops, type Voice } from "@/stores/voice";
import { tell, useHost } from "./voice/host";
import { canSpeak, useAhead, useSpeech } from "./voice/use-speech";

const HEAD = "[data-head]";
const pointOf = (at: { block: number; row?: number }) => `[data-nth="${at.block}"]${at.row === undefined ? "" : ` [data-row="${at.row}"]`}`;

/** What is said stands out, and the rest of the slide steps back. What is not revealed yet stays hidden. */
function markCss(at: Line["at"]): string {
  const base = [`[data-aloud] :is(${HEAD}, [data-nth], [data-nth] [data-row]) { transition: filter .3s ease, outline-color .3s ease; outline: .25cqw solid transparent; outline-offset: .7cqw }`,
    // The rows of a table touch each other.
    `[data-aloud] [data-kind="table"] [data-row] { outline-offset: -.25cqw }`].join("\n");
  if (!at) return base;
  const css = [base];
  const dim = "{ filter: opacity(.35) }";
  const ring = "{ outline-color: #3b82f6; border-radius: .6cqw }";
  if ("head" in at) return [...css, `[data-aloud] [data-nth] ${dim}`].join("\n");
  css.push(`[data-aloud] :is(${HEAD}, [data-nth]:not([data-nth="${at.block}"])) ${dim}`);
  if (at.row !== undefined) css.push(`[data-aloud] [data-nth="${at.block}"] [data-row]:not([data-row="${at.row}"]) ${dim}`);
  css.push(`[data-aloud] ${pointOf(at)} ${ring}`);
  return css.join("\n");
}

const HOVER = `[data-aloud] :is(${HEAD}, [data-nth]:not(:has([data-row])), [data-nth] [data-row]):hover { outline-color: rgba(59,130,246,.55); cursor: pointer }`;

const STOPS: [Stops, string][] = [["never", "Never, go on to the end"], ["slide", "After every slide"], ["point", "After every point"]];
const small = "text-xs font-normal text-muted-foreground";
const round = "grid size-9 shrink-0 place-items-center rounded-md border border-zinc-800 text-zinc-300 hover:bg-zinc-900 disabled:opacity-40";

/** Reads the deck aloud, point by point, and shows on the slide which one it is at. */
export function ReadAloud({ index, stage, notes, natural }: { index: number; stage: RefObject<HTMLElement | null>; notes: boolean; natural: boolean }) {
  const { deck, options } = useDeck();
  const p = usePresent();
  const v = useVoice();
  const host = useHost();
  /** Md2Magic shows it on the way through a file. */
  const tour = host.play !== undefined;
  const voice: Voice = tour ? (host.voice as Voice) : natural ? v.voice : "device";
  const own = notes && v.notes;
  const script = useMemo(() => deck.slides.map((_, i) => speechOf(deck.slides, i, options, own)).map((l) => (tour && host.brief ? shortOf(l) : l)), [deck.slides, options, own, tour, host.brief]);
  const lines = script[index];
  /** Where it is on this slide. On another one it begins at the top; at `lines.length` it has said all of it. */
  const [place, setPlace] = useState({ index, at: 0, turn: 0 });
  const at = place.index === index ? Math.min(place.at, lines.length) : 0;
  const line = lines[at] as Line | undefined;
  const last = index === deck.slides.length - 1;
  const speaking = p.speaking && !!line;

  const go = (to: number) => {
    setPlace((old) => ({ index, at: to, turn: old.turn + 1 }));
  };
  const nextSlide = () => {
    if (!last) return p.goTo(index + 1);
    p.set({ speaking: false });
  };
  const next = () => (at + 1 < lines.length ? go(at + 1) : last ? go(lines.length) : p.goTo(index + 1));
  const previous = () => {
    if (at > 0) return go(at - 1);
    if (index > 0) p.goTo(index - 1);
  };

  const [wait, setWait] = useState<string | null>(null);
  const id = `${index} ${at} ${place.turn}`;
  const forward = useEffectEvent(() => {
    const end = at + 1 >= lines.length;
    if (tour) {
      if (!end) return go(at + 1);
      if (!last) return nextSlide();
      p.set({ speaking: false });
      return tell("played");
    }
    if (line?.stop || v.stops === "point" || (end && (v.stops === "slide" || last))) {
      p.set({ speaking: false });
      return go(at + 1);
    }
    if (end) nextSlide();
    else go(at + 1);
  });
  // The pause after a line. Its own state, so that Pause and a click elsewhere end it.
  useEffect(() => {
    if (wait !== id || !speaking) return;
    const timer = setTimeout(() => forward(), line?.pause !== undefined ? line.pause * 1000 : at + 1 >= lines.length ? 900 : 250);
    return () => clearTimeout(timer);
  }, [wait, id, speaking, line, at, lines.length]);

  const soon = useMemo(() => [...lines.slice(at), ...(script[index + 1] ?? [])].map((l) => l.text).filter(Boolean), [lines, at, script, index]);
  const rest = useMemo(() => [...script.slice(index + 2), ...script.slice(0, index)].flat().map((l) => l.text).filter(Boolean), [script, index]);
  const { loading, waiting, progress, problem } = useSpeech({ voice, speaking: speaking && wait !== id, id, text: line?.text ?? "", soon, rest, onDone: () => setWait(id) });

  // The tour opens it before its turn, to get the first words ready.
  const coming = useMemo(() => (tour ? script.flat().map((l) => l.text).filter(Boolean) : []), [tour, script]);
  useAhead(coming, voice, tour && !p.speaking);

  // What it is about has to be on the slide.
  const reveal = useEffectEvent((clicks: number) => p.click < clicks && p.set({ click: clicks }));
  useEffect(() => {
    if (line && speaking) reveal(line.clicks);
  }, [line, speaking]);
  const firstTime = useEffectEvent(() => !v.used && v.set({ used: true }));
  useEffect(() => {
    if (speaking) firstTime();
  }, [speaking]);

  const toggle = () => {
    if (p.speaking) return p.set({ speaking: false });
    if (!line) {
      if (last) p.goTo(0);
      else p.goTo(index + 1);
    }
    p.set({ speaking: true });
  };
  // V, while everything on this slide was said.
  const stuck = useEffectEvent(() => {
    if (last) p.goTo(0);
    else p.goTo(index + 1);
  });
  useEffect(() => {
    if (p.speaking && !line) stuck();
  }, [p.speaking, line]);

  const words = line?.text;
  useEffect(() => {
    if (tour && speaking && words) tell("saying", { text: words });
  }, [tour, speaking, words]);

  // A click on a point reads from there.
  const pick = useEffectEvent((e: MouseEvent) => {
    const el = e.target as Element;
    if (p.pen || el.closest("a, button, [role=checkbox], input, summary, video, iframe")) return;
    const block = el.closest("[data-nth]")?.getAttribute("data-nth");
    const row = el.closest("[data-row]")?.getAttribute("data-row");
    const to = lines.findIndex(({ at: a }) => (a && "head" in a ? !!el.closest(HEAD) : !!a && block != null && a.block === +block && (a.row === undefined || (row != null && a.row === +row))));
    if (to < 0) return;
    go(to);
    p.set({ speaking: true });
  });
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const click = (e: MouseEvent) => pick(e);
    el.setAttribute("data-aloud", "");
    el.addEventListener("click", click);
    return () => {
      el.removeAttribute("data-aloud");
      el.removeEventListener("click", click);
    };
  }, [stage]);

  const left = progress?.seconds ? `, about ${progress.seconds} s left` : "";
  const status = problem
    ? "The natural voice did not load, so this is your device's."
    : loading !== null
      ? `Getting the voice, ${loading}%. Only once.`
      : waiting
        ? `Preparing the voice: ${progress?.made ?? 0} of ${progress?.of ?? script.flat().length} ready${left}`
        : "";
  const shown = v.mark && line ? line.at : null;
  const text = line ? line.text || "Look at the slide" : last ? "That was the last slide." : "Stopped here. Press Play to go on.";
  return (
    <div role="group" aria-label="Read aloud" className="flex shrink-0 flex-wrap items-center gap-2 px-4 pb-3 sm:h-16 sm:flex-nowrap">
      <style>{`${markCss(shown)}\n${HOVER}`}</style>
      <button type="button" className={round} aria-label="Previous point" title="Previous point" disabled={at === 0 && index === 0} onClick={previous}><Icon name="skip-back" /></button>
      <button type="button" title="V" onClick={toggle} className="flex h-9 w-24 shrink-0 items-center justify-center gap-1.5 rounded-md bg-blue-600 text-[13px] font-semibold text-white hover:bg-blue-500">
        <Icon name={p.speaking ? "pause" : "play"} /> {p.speaking ? "Pause" : "Play"}
      </button>
      <button type="button" className={round} aria-label="Next point" title="Next point" disabled={!line && last} onClick={next}><Icon name="skip-forward" /></button>
      <div className="min-w-0 flex-1 px-2 max-sm:order-first max-sm:basis-full max-sm:px-0">
        <p className="truncate text-sm text-zinc-100" title={text}>{text}</p>
        <p role="status" className={cn("truncate text-xs tabular-nums", problem ? "text-amber-400" : "text-zinc-500")}>{status || (line ? `${at + 1} of ${lines.length} on this slide · click a point to read from there` : "\u00a0")}</p>
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger className="flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-zinc-800 px-2.5 text-xs text-zinc-300 hover:bg-zinc-900 max-sm:ml-auto" aria-label="Voice" title="Voice"><Icon name="user-sound" /> <span className="max-sm:hidden">{[...QUICK_VOICES, ...FULL_VOICES].find(([key]) => key === voice)?.[1] ?? "Device"}</span></DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="end" className="w-64">
          <DropdownMenuRadioGroup value={voice} onValueChange={(to) => v.set({ voice: to as Voice })}>
            {canSpeak() && <DropdownMenuRadioItem value="device">Voice of this device</DropdownMenuRadioItem>}
            {natural && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuLabel className={small}>Natural and quick, in English. The first time downloads about 20 MB.</DropdownMenuLabel>
                {QUICK_VOICES.map(([key, name, how]) => <DropdownMenuRadioItem key={key} value={key}>{name} <span className="text-muted-foreground">{how}</span></DropdownMenuRadioItem>)}
                <DropdownMenuSeparator />
                <DropdownMenuLabel className={small}>Natural and fuller. Downloads about 90 MB once, and prepares the slides before it begins.</DropdownMenuLabel>
                {FULL_VOICES.map(([key, name, how]) => <DropdownMenuRadioItem key={key} value={key}>{name} <span className="text-muted-foreground">{how}</span></DropdownMenuRadioItem>)}
                <DropdownMenuSeparator />
                <DropdownMenuLabel className={small}>Your text stays in this browser.</DropdownMenuLabel>
              </>
            )}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <DropdownMenu>
        <DropdownMenuTrigger className={round} aria-label="Reading options" title="Where it stops, and what it shows"><Icon name="sliders-horizontal" /></DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="end" className="w-72">
          <DropdownMenuLabel className={small}>Stop and wait for me</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={v.stops} onValueChange={(to) => v.set({ stops: to as Stops })}>
            {STOPS.map(([key, name]) => <DropdownMenuRadioItem key={key} value={key}>{name}</DropdownMenuRadioItem>)}
          </DropdownMenuRadioGroup>
          <DropdownMenuSeparator />
          <DropdownMenuCheckboxItem checked={v.mark} onCheckedChange={(mark) => v.set({ mark })}>Highlight what is being said</DropdownMenuCheckboxItem>
          {notes && <DropdownMenuCheckboxItem checked={v.notes} onCheckedChange={(on) => v.set({ notes: on })}>Read my notes, where there are some</DropdownMenuCheckboxItem>}
          <DropdownMenuSeparator />
          <DropdownMenuLabel className={small}>In the notes of a slide: <code>@stop 2</code> waits after the second point, <code>@pause 2: 3</code> for 3 seconds, <code>@skip 2</code> leaves it out, and <code>@audio 2: …</code> says something else.</DropdownMenuLabel>
        </DropdownMenuContent>
      </DropdownMenu>
      <button type="button" className={round} aria-label="Close reading aloud" onClick={() => p.set({ aloud: false, speaking: false })}><Icon name="x" /></button>
    </div>
  );
}
