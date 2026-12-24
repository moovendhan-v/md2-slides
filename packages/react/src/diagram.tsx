"use client";

import { useMemo, useRef, useState, type CSSProperties } from "react";
import { ArchView } from "@/components/slide/blocks/arch-block";
import { useSuggestions } from "@/components/editor/use-suggestions";
import { highlightArch } from "@/domain/deck/highlight";
import { cn } from "@/lib/utils";
import type { ArchDiagramProps, ArchEditorProps } from "./diagram-types";
import { useChrome } from "./theme";

const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
const look = (dark: boolean, accent?: string) => ({
  mode: dark ? ("dark" as const) : ("light" as const),
  accent: accent ?? (dark ? "#60a5fa" : "#2563eb"),
  fg: dark ? "#fafafa" : "#18181b",
  muted: dark ? "#a1a1aa" : "#52525b",
  mono: MONO,
});

export const ArchDiagram: typeof import("./diagram-types").ArchDiagram = function ArchDiagram({ code, theme = "inherit", accent, className, style }: ArchDiagramProps) {
  const root = useRef<HTMLDivElement>(null);
  const { dark } = useChrome(theme, root);
  return (
    <div ref={root} className={className} style={style}>
      <ArchView code={code} look={look(dark, accent)} size={() => "10px"} noteSize="12px" />
    </div>
  );
};

const LINE = 20;
/** The textarea and the coloured copy under it must break lines at exactly the same places. */
const FLOW: CSSProperties = { fontFamily: MONO, fontSize: 13, lineHeight: `${LINE}px`, whiteSpace: "pre-wrap", overflowWrap: "break-word", tabSize: 2, padding: 16, margin: 0, border: 0, scrollbarGutter: "stable" };

export const ArchEditor: typeof import("./diagram-types").ArchEditor = function ArchEditor({ value, onChange, readOnly = false, theme = "inherit", accent, sourceRef, className, style }: ArchEditorProps) {
  const root = useRef<HTMLDivElement>(null);
  const chrome = useChrome(theme, root);
  const text = useRef<HTMLTextAreaElement>(null);
  const rows = useRef<(HTMLDivElement | null)[]>([]);
  const suggestions = useSuggestions({ source: text, row: (line) => rows.current[line], lineHeight: LINE, arch: true });
  const [scroll, setScroll] = useState(0);
  const lines = useMemo(() => value.split("\n").map(highlightArch), [value]);
  return (
    <div ref={root} data-md2slides-diagram="" className={cn("m2s-root", chrome.dark && "m2s-dark", chrome.host && "m2s-host", className)} style={style}>
      <div className="@container/diagram flex min-h-0 flex-1 flex-col">
        <div className="flex min-h-0 flex-1 flex-col @[44rem]/diagram:flex-row">
          {!readOnly && (
            <div className="relative min-h-40 flex-1 overflow-hidden border-b border-border @[44rem]/diagram:max-w-[38%] @[44rem]/diagram:border-r @[44rem]/diagram:border-b-0">
              <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden" style={FLOW}>
                <div style={{ transform: `translateY(${-scroll}px)` }}>
                  {lines.map((segs, i) => (
                    <div key={i} ref={(el) => void (rows.current[i] = el)} style={{ minHeight: LINE }}>
                      {segs.map((s, k) => (
                        <span key={k} style={{ color: s.c }}>{s.t}</span>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
              <textarea
                ref={text}
              aria-label="Diagram as text"
              {...suggestions.aria}
                value={value}
                readOnly={!onChange}
                spellCheck={false}
                onChange={(e) => {
                onChange?.(e.target.value);
                suggestions.typed(e.target);
              }}
              onKeyDown={(e) => void suggestions.onKeyDown(e)}
              onClick={suggestions.close}
              onBlur={suggestions.close}
                onScroll={(e) => {
                setScroll(e.currentTarget.scrollTop);
                suggestions.close();
              }}
                onFocus={(e) => {
                  if (sourceRef) sourceRef.current = e.currentTarget;
                }}
                className="absolute inset-0 size-full resize-none overflow-y-auto bg-transparent text-transparent caret-foreground outline-none"
                style={FLOW}
              />
            </div>
          )}
          <div className="min-h-0 min-w-0 flex-[2] overflow-auto p-6">
            <div className="grid min-h-full place-items-center">
              {value.trim() ? (
                <ArchView code={value} look={look(chrome.dark, accent)} size={() => "11px"} noteSize="12px" />
              ) : (
                <p className="text-sm text-muted-foreground">Write a name, or an arrow like User -&gt; API, to start.</p>
              )}
            </div>
          </div>
        </div>
      </div>
      {!readOnly && suggestions.list}
    </div>
  );
};
