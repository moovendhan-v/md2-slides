"use client";

import { useMemo, useRef, type KeyboardEvent } from "react";
import { highlightDeck } from "@/domain/deck/highlight";
import { continueList } from "@/domain/source/typing";
import { typeInto, useSuggestions } from "@/components/editor/use-suggestions";
import { useSession } from "@/stores/session";
import { pasteCells } from "./paste-table";

interface Props {
  value: string;
  label: string;
  onChange: (value: string) => void;
  /** The caret moved to this line, counted from 0. */
  onLine?: (line: number) => void;
  onFocus?: () => void;
  onBlur?: (e: React.FocusEvent) => void;
  /** `/` on an empty line. */
  onSlash?: (at: { x: number; y: number }, line: number) => void;
}

/** A piece of a deck's Markdown with colours, line numbers and suggestions, as tall as its text. */
export function CodeArea({ value, label, onChange, onLine, onFocus, onBlur, onSlash }: Props) {
  const size = useSession((s) => s.textPct) / 100;
  const LINE = Math.round(20 * size);
  const ta = useRef<HTMLTextAreaElement>(null);
  const rows = useRef<(HTMLDivElement | null)[]>([]);
  const suggestions = useSuggestions({ source: ta, row: (line) => rows.current[line], lineHeight: LINE });
  const lines = useMemo(() => highlightDeck(value.split("\n")), [value]);
  const lineAt = (el: HTMLTextAreaElement) => el.value.slice(0, el.selectionStart).split("\n").length - 1;

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;
    if (suggestions.onKeyDown(e)) return;
    if (e.key === "Escape") return el.blur();
    if (e.key === "Enter" && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.nativeEvent.isComposing && el.selectionStart === el.selectionEnd) {
      const next = continueList(el.value, el.selectionStart);
      if (!next) return;
      e.preventDefault();
      typeInto(el, next.from, next.to, next.text);
    } else if (e.key === "/" && onSlash && !el.value.split("\n")[lineAt(el)].trim()) {
      e.preventDefault();
      const line = lineAt(el);
      const r = rows.current[line]?.getBoundingClientRect() ?? el.getBoundingClientRect();
      onSlash({ x: r.left, y: r.top + LINE + 4 }, line);
    }
  };
  const flow: React.CSSProperties = { fontSize: 13 * size, lineHeight: `${LINE}px`, whiteSpace: "pre-wrap", overflowWrap: "break-word", padding: "10px 12px 10px 48px" };
  return (
    <div className="relative font-mono">
      {suggestions.list}
      <div aria-hidden style={flow}>
        {lines.map((segs, i) => (
          <div key={i} className="relative" style={{ minHeight: LINE }}>
            <span data-n={i + 1} className="absolute -left-12 w-9 text-right text-muted-foreground/60 before:content-[attr(data-n)]" />
            <div ref={(el) => void (rows.current[i] = el)}>
              {segs.map((s, j) => (
                <span key={j} style={{ color: s.c }}>
                  {s.t}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
      <textarea
        ref={ta}
        value={value}
        aria-label={label}
        spellCheck={false}
        onChange={(e) => {
          onChange(e.target.value);
          suggestions.typed(e.target);
        }}
        {...suggestions.aria}
        onFocus={onFocus}
        onBlur={(e) => {
          suggestions.close();
          onBlur?.(e);
        }}
        onSelect={(e) => onLine?.(lineAt(e.currentTarget))}
        onClick={suggestions.close}
        onKeyDown={onKeyDown}
        onPaste={pasteCells}
        style={flow}
        className="absolute inset-0 resize-none overflow-hidden bg-transparent text-transparent caret-foreground outline-none"
      />
    </div>
  );
}
