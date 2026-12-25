"use client";

import { useEffect, useRef, useState } from "react";
import { pullColumn, readPad, settle, writePad, type Sides } from "@/domain/deck/spacing";
import { useDeck } from "@/app-shell/deck-context";
import { useDeckActions } from "@/hooks/use-deck-actions";
import { cn } from "@/lib/utils";
import { useEditor } from "@/stores/editor";
import { useInline } from "@/stores/inline";
import { useUi } from "@/stores/ui";
import { useWorkspace } from "@/stores/workspace";
import { usePull } from "../inline/handles";
import { usePlace } from "../inline/use-place";

interface Shape {
  slide: { x: number; y: number; w: number; h: number };
  /** Pixels in one percent of the slide's width, as its content is drawn. */
  unit: number;
  pad: Sides;
  /** Middle of the space below a block, and how many such spaces there are above it. */
  gaps: { x: number; y: number; before: number }[];
  gap: number;
  between: { x: number; y: number }[];
  widths: number[];
}

const round = (n: number) => Math.round(n * 10) / 10;

/** Where everything is on the large slide `i`, read from what is drawn. */
function measure(i: number): Shape | null {
  const slide = document.querySelector<HTMLElement>(`[data-slide-drop="${i}"]`);
  const content = [...(slide?.querySelectorAll<HTMLElement>("[data-slide-content]") ?? [])].find((c) => !c.closest("[inert]"));
  const pane = slide?.closest("[data-preview-pane]")?.getBoundingClientRect();
  const frame = content?.closest("[data-slide-frame]")?.getBoundingClientRect();
  if (!content || !frame || !pane || !content.offsetWidth) return null;
  const zoom = +content.style.zoom || 1;
  const unit = (frame.width / 100) * zoom;
  const cs = getComputedStyle(content);
  const side = (v: string) => round((parseFloat(v) * zoom) / unit);
  const seen = (y: number) => y > pane.top + 4 && y < pane.bottom - 4;
  const columns = [...content.querySelectorAll<HTMLElement>("[data-column]")];
  const rects = columns.map((c) => c.getBoundingClientRect());
  const inRow = rects.every((r) => r.top < rects[0].bottom);
  return {
    slide: { x: frame.left, y: frame.top, w: frame.width, h: frame.height },
    unit,
    pad: [side(cs.paddingTop), side(cs.paddingRight), side(cs.paddingBottom), side(cs.paddingLeft)],
    gap: columns[0] ? side(getComputedStyle(columns[0]).rowGap) : 1.5,
    gaps: columns.flatMap((c, k) => {
      const all = [...c.querySelectorAll<HTMLElement>(":scope > [data-block]")].map((b) => b.getBoundingClientRect());
      return all.slice(1).map((b, n) => ({ x: round(rects[k].left + rects[k].width / 2), y: round((all[n].bottom + b.top) / 2), before: n + 1 })).filter((g) => seen(g.y));
    }),
    between: inRow ? rects.slice(1).map((r, k) => ({ x: round((rects[k].right + r.left) / 2), y: round(Math.max(pane.top + 30, Math.min(pane.bottom - 30, r.top + r.height / 2))) })) : [],
    widths: rects.map((r) => round(r.width)),
  };
}

const SIDES = ["top", "right", "bottom", "left"] as const;

/** Pull the space around a slide's content, between its blocks and between its columns. Written as `pad`, `gap` and `cols`. */
export function SpacingHandles() {
  const { deck } = useDeck();
  const actions = useDeckActions();
  const [index, setIndex] = useState<number | null>(null);
  const [shape, setShape] = useState<Shape | null>(null);
  const [pulled, setPulled] = useState<{ what: string; value: string } | null>(null);
  const typing = useInline((s) => !!s.typing);
  const busy = useUi((s) => !!s.modal);
  const holding = useRef(false);
  const latest = useRef<(() => void) | null>(null);
  const slide = index === null ? undefined : deck.slides[index];
  const on = !!slide && !slide.imported && !busy && !typing;

  useEffect(() => {
    const over = (e: PointerEvent) => {
      if (holding.current || e.buttons || e.pointerType === "touch") return;
      const el = e.target as Element;
      if (el.closest?.("[data-spacing], [data-inline-tools]")) return;
      const at = el.closest?.<HTMLElement>("[data-preview-pane] [data-slide-drop]");
      setIndex(at ? +at.dataset.slideDrop! : null);
    };
    document.addEventListener("pointermove", over);
    return () => document.removeEventListener("pointermove", over);
  }, []);

  usePlace(on, () => {
    const now = measure(index!);
    if (JSON.stringify(now) !== JSON.stringify(shape)) setShape(now);
  }, latest);

  /** Set a directive. The first one adds a line, so what is chosen further down goes along. */
  const set = (key: string, value: string | null) => {
    const text = () => useWorkspace.getState().files[useWorkspace.getState().activeKey] ?? "";
    const before = text().split("\n").length;
    actions.setDirective(key, value, index!);
    const by = text().split("\n").length - before;
    if (!by) return;
    const { chosen } = useInline.getState();
    if (chosen && chosen.line > slide!.startLine) useInline.setState({ chosen: { ...chosen, line: chosen.line + by } });
    const { curLine } = useEditor.getState();
    if (curLine > slide!.startLine) useEditor.getState().set({ curLine: curLine + by });
  };
  const write = useRef(set);
  write.current = set;

  const hold = (what: string | null, value = "") => {
    holding.current = what !== null;
    setPulled(what === null ? null : { what, value });
  };
  if (!on || !shape || !slide) return null;
  const { slide: s, unit, pad } = shape;
  const [top, right, bottom, left] = [s.y + pad[0] * unit, s.x + s.w - pad[1] * unit, s.y + s.h - pad[2] * unit, s.x + pad[3] * unit];
  const mid = { x: (left + right) / 2, y: (top + bottom) / 2 };
  // Lower than the middle, where a block has its grip.
  const side = top + (bottom - top) * 0.8;
  const at = [{ x: mid.x, y: top - 7 }, { x: right + 7, y: side }, { x: mid.x, y: bottom + 7 }, { x: left - 7, y: side }];
  return (
    <div data-spacing className="pointer-events-none fixed inset-0 z-20">
      {pulled?.what.startsWith("pad") && <div className="absolute border border-dashed border-blue-500" style={{ left, top, width: Math.max(0, right - left), height: Math.max(0, bottom - top) }} />}
      {SIDES.map((name, k) => (
        <Handle
          key={name} {...at[k]} across={k % 2 === 1} label={`Space at the ${name}`} title={`Pull to change the space at the ${name}. Shift: both sides. Double-click: as in the theme`}
          value={pulled?.what === `pad ${name}` ? pulled.value : undefined}
          onReset={() => set("pad", null)}
          onEnd={() => hold(null)}
          start={() => {
            const from = readPad(slide.dir.pad, pad);
            hold(`pad ${name}`, String(from[k]));
            return (dx, dy, both) => {
              const out = [dy, -dx, -dy, dx][k] / unit;
              const other = (k + 2) % 4;
              const v = settle(from[k] + out, 0, k % 2 ? 40 : 24, both ? undefined : from[other]);
              const next = from.map((x, n) => (n === k || (both && n === other) ? v : x)) as Sides;
              hold(`pad ${name}`, String(v));
              write.current("pad", writePad(next));
            };
          }}
        />
      ))}
      {shape.gaps.map((g, k) => (
        <Handle
          key={`gap ${k}`} x={g.x} y={g.y} quiet label="Space between blocks" title="Pull to change the space between blocks. Double-click: as in the theme"
          value={pulled?.what === `gap ${k}` ? pulled.value : undefined}
          onReset={() => set("gap", null)}
          onEnd={() => hold(null)}
          start={() => {
            const [was, columns] = [shape.gap, (slide.dir.gap ?? "").split(/\s+/)[1]];
            hold(`gap ${k}`, String(was));
            return (_, dy) => {
              // The spaces above it grow too, so the pointer stays on this one.
              const v = settle(was + dy / unit / (g.before - 0.5), 0, 12);
              hold(`gap ${k}`, String(v));
              write.current("gap", columns ? `${v} ${columns}` : String(v));
            };
          }}
        />
      ))}
      {shape.between.map((c, k) => (
        <Handle
          key={`cols ${k}`} x={c.x} y={c.y} across tall label="Width of the columns" title="Pull to make a column wider. Double-click: all the same"
          value={pulled?.what === `cols ${k}` ? pulled.value : undefined}
          onReset={() => set("cols", null)}
          onEnd={() => hold(null)}
          start={() => {
            const from = shape.widths;
            const total = from.reduce((a, w) => a + w, 0);
            hold(`cols ${k}`, pullColumn(from, k, 0).replaceAll(" ", " / "));
            return (dx) => {
              const v = pullColumn(from, k, (dx / total) * 100);
              hold(`cols ${k}`, v.replaceAll(" ", " / "));
              write.current("cols", new Set(v.split(" ")).size === 1 ? null : v);
            };
          }}
        />
      ))}
    </div>
  );
}

interface HandleProps {
  x: number;
  y: number;
  /** Pulled left and right. */
  across?: boolean;
  tall?: boolean;
  /** Only shown under the pointer, as there can be many. */
  quiet?: boolean;
  label: string;
  title: string;
  value?: string;
  start: () => (dx: number, dy: number, shift: boolean) => void;
  onEnd: () => void;
  onReset: () => void;
}

function Handle({ x, y, across, tall, quiet, label, title, value, start, onEnd, onReset }: HandleProps) {
  const pull = usePull(start, onEnd);
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={label}
      title={title}
      {...pull}
      onDoubleClick={onReset}
      className={cn("group pointer-events-auto absolute flex -translate-x-1/2 -translate-y-1/2 touch-none items-center justify-center outline-none", across ? "w-4 cursor-ew-resize" : "h-4 cursor-ns-resize", across ? (tall ? "h-16" : "h-12") : "w-12")}
      style={{ left: x, top: y }}
    >
      <span
        className={cn(
          "rounded-full border border-white/80 bg-blue-500 shadow transition-opacity group-hover:opacity-100 group-active:opacity-100",
          across ? (tall ? "h-12 w-1.5" : "h-8 w-1.5") : "h-1.5 w-8",
          value !== undefined ? "opacity-100" : quiet ? "opacity-0" : "opacity-60",
        )}
      />
      {value !== undefined && <span className={cn("absolute rounded-md bg-blue-600 px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap text-white tabular-nums shadow", across ? "left-5" : "top-5")}>{value}</span>}
    </button>
  );
}
