"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { highlightMarkdown } from "@/domain/deck/highlight";
import { frontMatterEnd } from "@/domain/source/frontmatter";
import { lineOffset } from "@/domain/source/slides";
import { useDeck } from "@/app-shell/deck-context";
import { useEditor } from "@/stores/editor";
import { pref, useSession } from "@/stores/session";
import { useActiveSource, useWorkspace } from "@/stores/workspace";
import { cn } from "@/lib/utils";
import { AutoSuggest } from "./auto-suggest";

const LINE = 20;
const PAD = 12;
/** Line-number column. */
const GUTTER = 48;

/** Screen position of the caret at `col` of a mirror row, whichever wrapped line it is on. */
function caretPoint(row: HTMLElement, col: number) {
  const box = row.getBoundingClientRect();
  const walk = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(), left = col; n; n = walk.nextNode()) {
    const len = n.textContent?.length ?? 0;
    if (left > len) {
      left -= len;
      continue;
    }
    const at = document.createRange();
    at.setStart(n, left);
    at.collapse(true);
    const rects = at.getClientRects();
    const c = rects[rects.length - 1];
    if (c) return { x: c.left, y: Math.floor((c.top - box.top) / LINE) * LINE + box.top + LINE };
    break;
  }
  return { x: box.left, y: box.top + LINE };
}

/**
 * Plain `<textarea>` over a syntax-coloured mirror. Keeps native editing,
 * IME and undo while giving deck-aware highlighting and an error gutter.
 * Each mirror row holds its own line number, so numbers stay aligned when long lines wrap.
 */
export function MarkdownEditor() {
  const src = useActiveSource();
  const setSource = useWorkspace((s) => s.setSource);
  const { deck } = useDeck();
  const { curLine, jump, set } = useEditor();
  const wrap = useSession((s) => pref(s.prefs, "wrapLines", true));
  const ta = useRef<HTMLTextAreaElement>(null);
  const rows = useRef<(HTMLDivElement | null)[]>([]);
  const [scroll, setScroll] = useState({ top: 0, left: 0 });
  const [suggestPos, setSuggestPos] = useState<{ x: number; y: number } | null>(null);
  const [textBeforeCaret, setTextBeforeCaret] = useState("");

  const lines = useMemo(() => {
    const L = src.split("\n");
    const fm = frontMatterEnd(L);
    return L.map((t, i) => highlightMarkdown(t, i > 0 && i < fm));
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
  }, [jump]);

  const syncCaret = (el: HTMLTextAreaElement) => {
    const ln = el.value.slice(0, el.selectionStart).split("\n").length - 1;
    const lineStr = el.value.slice(0, el.selectionStart).split("\n").pop() ?? "";
    setTextBeforeCaret(lineStr);

    // After the mirror has caught up with the text.
    requestAnimationFrame(() => {
      const row = rows.current[ln];
      if (!row) return;
      const p = caretPoint(row, lineStr.length);
      setSuggestPos({ x: Math.min(p.x, window.innerWidth - 300), y: p.y + 4 });
    });

    const st = useEditor.getState();
    if (ln !== st.curLine || el.selectionStart !== st.caret) set({ curLine: ln, caret: el.selectionStart });
  };

  const handleSuggestSelect = (insertVal: string, replaceLen: number) => {
    const el = ta.current;
    if (!el) return;
    const pos = el.selectionStart;
    const before = el.value.slice(0, pos - replaceLen);
    const after = el.value.slice(pos);
    const nextText = before + insertVal + after;
    setSource(nextText);
    const nextCaret = before.length + insertVal.length;
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(nextCaret, nextCaret);
      syncCaret(el);
    });
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;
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
        const at = row ? caretPoint(row, 0) : { x: el.getBoundingClientRect().left, y: el.getBoundingClientRect().top + LINE };
        set({ insertOpen: true, syntaxOpen: false, insertAt: { x: at.x, y: at.y + 6 } });
      }
    }
  };

  // The textarea and its mirror must break lines at exactly the same places.
  const flow: React.CSSProperties = wrap ? { whiteSpace: "pre-wrap", overflowWrap: "break-word" } : { whiteSpace: "pre" };
  const mono = "font-mono text-[13px] leading-5";
  return (
    <div className="relative flex min-h-0 flex-1 overflow-hidden bg-background">
      <AutoSuggest
        textBeforeCaret={textBeforeCaret}
        position={suggestPos}
        onSelect={handleSuggestSelect}
        onClose={() => setTextBeforeCaret("")}
      />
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
          ref={ta}
          value={src}
          spellCheck={false}
          aria-label="Deck Markdown"
          wrap={wrap ? "soft" : "off"}
          onChange={(e) => {
            setSource(e.target.value);
            syncCaret(e.target);
          }}
          onSelect={(e) => syncCaret(e.currentTarget)}
          onClick={(e) => syncCaret(e.currentTarget)}
          onKeyDown={onKeyDown}
          onKeyUp={(e) => syncCaret(e.currentTarget)}
          onScroll={(e) => setScroll({ top: e.currentTarget.scrollTop, left: e.currentTarget.scrollLeft })}
          className={`${mono} absolute inset-y-0 right-0 resize-none bg-transparent text-transparent caret-foreground outline-none`}
          style={{ ...flow, left: GUTTER, width: `calc(100% - ${GUTTER}px)`, padding: `${PAD}px ${PAD}px 200px 4px`, overflowX: wrap ? "hidden" : "auto", overflowY: "auto", scrollbarGutter: "stable" }}
        />
      </div>
    </div>
  );
}

