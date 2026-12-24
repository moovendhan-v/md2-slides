"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { suggest, type Suggestion, type Suggestions } from "@/domain/suggest";
import { plainSnippet } from "@/domain/suggest/snippet";
import { cn } from "@/lib/utils";
import { caretPoint } from "./caret-point";

const HEIGHT = 264;
const WIDTH = 340;
const MARK: Record<Suggestion["kind"], [string, string]> = {
  block: ["▦", "text-violet-400"],
  value: ["◆", "text-sky-400"],
  key: ["≡", "text-amber-500"],
  name: ["●", "text-emerald-500"],
  arrow: ["→", "text-blue-400"],
};

/** Replace part of a textarea the way typing does, so the browser's own undo takes it back. */
export function typeInto(el: HTMLTextAreaElement, from: number, to: number, text: string, select?: [number, number]) {
  el.focus({ preventScroll: true });
  el.setSelectionRange(from, to);
  const done = text ? document.execCommand("insertText", false, text) : document.execCommand("delete");
  if (!done) {
    el.setRangeText(text, from, to, "end");
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }
  if (select) el.setSelectionRange(from + select[0], from + select[1]);
}

interface Open extends Suggestions {
  x: number;
  y: number;
  /** Opens upwards when there is no room below. */
  up: boolean;
  line: number;
}

interface Config {
  source: RefObject<HTMLTextAreaElement | null>;
  /** The coloured copy of a line, to place the list at the caret. */
  row: (line: number) => HTMLElement | null | undefined;
  lineHeight: number;
  /** The text is one architecture diagram. */
  arch?: boolean;
}

/**
 * Suggestions while typing, as in VS Code: arrows choose, Tab or Enter takes, Escape closes, Ctrl+Space asks.
 * Enter only takes one that was chosen or clearly meant; otherwise it stays a new line.
 */
export function useSuggestions({ source, row, lineHeight, arch }: Config): {
  /** Call with every change that comes from typing. */
  typed: (el: HTMLTextAreaElement) => void;
  close: () => void;
  /** True when the key was used up. */
  onKeyDown: (e: KeyboardEvent<HTMLTextAreaElement>) => boolean;
  list: ReactNode;
  aria: Record<string, string | boolean | undefined>;
} {
  const id = useId();
  const [open, setOpen] = useState<Open | null>(null);
  const [at, setAt] = useState(0);
  const [chosen, setChosen] = useState(false);
  const busy = useRef(false);
  const active = useRef<HTMLDivElement>(null);

  const close = () => setOpen(null);
  const look = (el: HTMLTextAreaElement, asked = false) => {
    if (busy.current) return;
    if (el.selectionStart !== el.selectionEnd) return close();
    const before = el.value.slice(0, el.selectionStart);
    const line = before.split("\n").length - 1;
    const col = before.length - (before.lastIndexOf("\n") + 1);
    const found = suggest(el.value.split("\n"), line, col, { arch, asked });
    if (!found) return close();
    // The coloured copy shows the new text one frame later.
    requestAnimationFrame(() => {
      const r = row(line);
      // A key pressed in between may have moved the caret: the list would be for another place.
      if (!r || document.activeElement !== el || el.selectionStart !== before.length) return close();
      const p = caretPoint(r, found.from, lineHeight);
      const up = p.y + HEIGHT > window.innerHeight && p.y - lineHeight > HEIGHT;
      setAt(0);
      setChosen(false);
      setOpen({ ...found, line, x: Math.max(8, Math.min(p.x, window.innerWidth - WIDTH - 8)), y: up ? p.y - lineHeight - 4 : p.y + 4, up });
    });
  };

  const take = (s: Suggestion) => {
    const el = source.current;
    if (!el || !open) return;
    const to = el.selectionStart;
    const from = el.value.lastIndexOf("\n", to - 1) + 1 + open.from;
    const { text, select } = plainSnippet(s.insert);
    busy.current = true;
    typeInto(el, from, to, text, select);
    busy.current = false;
    close();
    // A key or an arrow is half of something: go on with what can follow it.
    if (s.kind === "arrow" || s.label === "[logo]" || (s.kind === "key" && /(: |\$1\])$/.test(s.insert))) requestAnimationFrame(() => look(el));
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return false;
    if (e.key === " " && e.ctrlKey) {
      e.preventDefault();
      look(e.currentTarget, true);
      return true;
    }
    if (!open) return false;
    const n = open.items.length;
    const plain = !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey;
    if (plain && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      // Not touched yet: the first press marks the first one.
      setAt((i) => (e.key === "ArrowUp" ? (i - 1 + n) % n : chosen || open.sure ? (i + 1) % n : i));
      setChosen(true);
    } else if (plain && (e.key === "Tab" || (e.key === "Enter" && (chosen || open.sure)))) take(open.items[at]);
    else if (e.key === "Escape") close();
    else {
      if (/^(Arrow|Home|End|Page|Enter)/.test(e.key)) close();
      return false;
    }
    e.preventDefault();
    e.stopPropagation();
    return true;
  };

  useEffect(() => {
    // In braces: some browsers return a promise, which React would take for a clean-up.
    active.current?.scrollIntoView({ block: "nearest" });
  }, [at, open]);

  const marked = chosen || open?.sure;
  const list = open && (
    <div
      id={id}
      role="listbox"
      aria-label="Suggestions"
      className="fixed z-50 flex flex-col overflow-hidden rounded-lg border border-border bg-popover text-popover-foreground shadow-xl"
      style={{ left: open.x, top: open.y, width: WIDTH, maxHeight: HEIGHT, transform: open.up ? "translateY(-100%)" : undefined }}
    >
      <div className="min-h-0 flex-1 overflow-y-auto p-1">
        {open.items.map((s, i) => (
          <div
            key={`${s.kind}${s.label}`}
            id={`${id}-${i}`}
            ref={i === at ? active : undefined}
            role="option"
            aria-selected={i === at}
            title={s.detail}
            onMouseDown={(e) => {
              e.preventDefault();
              take(s);
            }}
            className={cn("flex cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-[13px] leading-5", i === at ? (marked ? "bg-accent text-accent-foreground" : "ring-1 ring-border ring-inset") : "hover:bg-accent/60")}
          >
            <span aria-hidden className={cn("w-3 shrink-0 text-center text-[11px]", MARK[s.kind][1])}>{MARK[s.kind][0]}</span>
            <span className="shrink-0 font-mono whitespace-pre">
              {[...s.label].map((c, k) => (s.hits.includes(k) ? <b key={k} className="font-semibold text-blue-500">{c}</b> : c))}
            </span>
            <span className="min-w-0 flex-1 truncate text-right text-[11px] text-muted-foreground">{s.detail}</span>
          </div>
        ))}
      </div>
      <div className="shrink-0 border-t border-border px-2.5 py-1 text-[11px] text-muted-foreground">
        {marked ? "Enter or Tab" : "Tab"} to insert · ↑↓ to choose · Esc to close
      </div>
    </div>
  );
  return {
    typed: look,
    close,
    onKeyDown,
    list,
    aria: { "aria-autocomplete": "list", "aria-controls": open ? id : undefined, "aria-activedescendant": open ? `${id}-${at}` : undefined },
  };
}
