"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { highlightDeck } from "@/domain/deck/highlight";
import { frontMatterEnd } from "@/domain/source/frontmatter";
import { lineOffset } from "@/domain/source/slides";
import { useDeck } from "@/app-shell/deck-context";
import { useEditor } from "@/stores/editor";
import { pref, useSession } from "@/stores/session";
import { useActiveSource, useWorkspace } from "@/stores/workspace";
import { calm } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { caretPoint } from "@/components/editor/caret-point";
import { typeInto, useSuggestions } from "@/components/editor/use-suggestions";
import { continueList } from "@/domain/source/typing";
import { pasteCells } from "./paste-table";

const PAD = 12;

/**
 * Plain `<textarea>` over a syntax-coloured mirror. Keeps native editing,
 * IME and undo while giving deck-aware highlighting and an error gutter.
 * Each mirror row holds its own line number, so numbers stay aligned when long lines wrap.
 */
export function MarkdownEditor() {
  const src = useActiveSource();
  const setSource = useWorkspace((s) => s.setSource);
  const { deck } = useDeck();
  const { curLine, jump, shown, set } = useEditor();
  const wrap = useSession((s) => pref(s.prefs, "wrapLines", true));
  const size = useSession((s) => s.textPct) / 100;
  const LINE = Math.round(20 * size);
  /** Line-number column. */
  const GUTTER = Math.round(48 * size);
  const ta = useRef<HTMLTextAreaElement>(null);
  const rows = useRef<(HTMLDivElement | null)[]>([]);
  const [scroll, setScroll] = useState({ top: 0, left: 0 });
  const suggestions = useSuggestions({ source: ta, row: (line) => rows.current[line], lineHeight: LINE });

  const lines = useMemo(() => {
    const L = src.split("\n");
    return highlightDeck(L, frontMatterEnd(L));
  }, [src]);
  const errLines = useMemo(() => new Set(deck.problems.filter((p) => p.sev === "error").map((p) => p.line)), [deck.problems]);

  // Honour jump requests from the preview, strip, palette and problems list.
  useEffect(() => {
    const el = ta.current;
    if (!el || !jump) return;
    const { start, end } = lineOffset(el.value, jump.line);
    el.focus({ preventScroll: true });
    el.setSelectionRange(start, end);
    el.scrollTop = Math.max(0, (rows.current[jump.line]?.parentElement?.offsetTop ?? jump.line * LINE) - 120);
    // The size of a line only matters for the jump itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jump]);

  // Something was chosen on the slide: show where it is written.
  useEffect(() => {
    const el = ta.current;
    const row = shown && rows.current[shown.line]?.parentElement;
    if (!el || !row || document.activeElement === el) return;
    if (row.offsetTop < el.scrollTop + 20 || row.offsetTop + row.offsetHeight > el.scrollTop + el.clientHeight - 20) el.scrollTo({ top: Math.max(0, row.offsetTop - el.clientHeight / 3), behavior: calm() ? "auto" : "smooth" });
  }, [shown]);

  const syncCaret = (el: HTMLTextAreaElement) => {
    const ln = el.value.slice(0, el.selectionStart).split("\n").length - 1;
    const st = useEditor.getState();
    if (ln !== st.curLine || el.selectionStart !== st.caret) set({ curLine: ln, caret: el.selectionStart });
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;
    if (suggestions.onKeyDown(e)) return;
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && el.selectionStart === el.selectionEnd) {
      const next = continueList(el.value, el.selectionStart);
      if (next) {
        e.preventDefault();
        typeInto(el, next.from, next.to, next.text);
      }
    }
    if (e.key === "Tab") {
      e.preventDefault();
      const a = el.selectionStart;
      setSource(el.value.slice(0, a) + "  " + el.value.slice(el.selectionEnd));
      requestAnimationFrame(() => el.setSelectionRange(a + 2, a + 2));
    }
    if (e.key === "/") {
      const before = el.value.slice(0, el.selectionStart).split("\n").pop() ?? "";
      const after = el.value.slice(el.selectionStart).split("\n")[0];
      if (!before.trim() && !after.trim()) {
        e.preventDefault();
        const ln = el.value.slice(0, el.selectionStart).split("\n").length - 1;
        const row = rows.current[ln];
        const at = row ? caretPoint(row, 0, LINE) : { x: el.getBoundingClientRect().left, y: el.getBoundingClientRect().top + LINE };
        set({ insertOpen: true, insertInto: null, syntaxOpen: false, insertAt: { x: at.x, y: at.y + 6 } });
      }
    }
  };

  // The textarea and its mirror must break lines at exactly the same places.
  const flow: React.CSSProperties = { fontSize: 13 * size, lineHeight: `${LINE}px`, ...(wrap ? { whiteSpace: "pre-wrap", overflowWrap: "break-word" } : { whiteSpace: "pre" }) };
  const mono = "font-mono";
  return (
    <div className="relative flex min-h-0 flex-1 overflow-hidden bg-background">
      {suggestions.list}
      <div className="relative min-w-0 flex-1">
        <div className={`${mono} pointer-events-none absolute inset-0 overflow-hidden`} style={{ ...flow, scrollbarGutter: "stable" }} aria-hidden>
          <div className="relative" style={{ transform: `translate(${-scroll.left}px, ${-scroll.top}px)`, padding: `${PAD}px 0 200px` }}>
            {lines.map((segs, i) => (
              <div
                key={i}
                style={{ background: i === curLine ? "color-mix(in oklab, var(--foreground) 5%, transparent)" : undefined, minHeight: LINE, padding: `0 ${PAD}px 0 ${GUTTER + 4}px` }}
                className="relative"
              >
                <span
                  data-n={i + 1}
                  style={{ width: GUTTER, transform: `translateX(${scroll.left}px)` }}
                  className={cn("absolute inset-y-0 left-0 bg-background pr-3 text-right before:content-[attr(data-n)]", errLines.has(i) ? "text-red-400" : i === curLine ? "text-foreground/85" : "text-muted-foreground/60")}
                />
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
        </div>
        <textarea
          data-m2s-source=""
          onPaste={pasteCells}
          ref={ta}
          value={src}
          spellCheck={false}
          aria-label="Deck Markdown"
          wrap={wrap ? "soft" : "off"}
          onChange={(e) => {
            setSource(e.target.value);
            syncCaret(e.target);
            suggestions.typed(e.target);
          }}
          onBlur={suggestions.close}
          {...suggestions.aria}
          onSelect={(e) => syncCaret(e.currentTarget)}
          onClick={(e) => {
            syncCaret(e.currentTarget);
            suggestions.close();
          }}
          onKeyDown={onKeyDown}
          onKeyUp={(e) => syncCaret(e.currentTarget)}
          onScroll={(e) => {
            setScroll({ top: e.currentTarget.scrollTop, left: e.currentTarget.scrollLeft });
            suggestions.close();
          }}
          className={`${mono} absolute inset-y-0 right-0 resize-none bg-transparent text-transparent caret-foreground outline-none`}
          style={{ ...flow, left: GUTTER, width: `calc(100% - ${GUTTER}px)`, padding: `${PAD}px ${PAD}px 200px 4px`, overflowX: wrap ? "hidden" : "auto", overflowY: "auto", scrollbarGutter: "stable" }}
        />
      </div>
    </div>
  );
}

