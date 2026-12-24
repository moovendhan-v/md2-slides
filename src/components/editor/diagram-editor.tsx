"use client";

import { useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import { ArchView } from "@/components/slide/blocks/arch-block";
import { highlightArch } from "@/domain/deck/highlight";
import { cn } from "@/lib/utils";
import { useSuggestions } from "./use-suggestions";

const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
export const diagramLook = (dark: boolean, accent?: string) => ({
  mode: dark ? ("dark" as const) : ("light" as const),
  accent: accent ?? (dark ? "#60a5fa" : "#2563eb"),
  fg: dark ? "#fafafa" : "#18181b",
  muted: dark ? "#a1a1aa" : "#52525b",
  mono: MONO,
});

const LINE = 20;
/** The textarea and the coloured copy under it must break lines at exactly the same places. */
const FLOW: CSSProperties = { fontFamily: MONO, fontSize: 13, lineHeight: `${LINE}px`, whiteSpace: "pre-wrap", overflowWrap: "break-word", tabSize: 2, padding: 16, margin: 0, border: 0, scrollbarGutter: "stable" };

interface Props {
  value: string;
  onChange?: (value: string) => void;
  readOnly?: boolean;
  dark: boolean;
  accent?: string;
  /** The picture on white while the text stays dark, or the other way round. Follows `dark` if left out. */
  darkPicture?: boolean;
  /** Set to the text box, to put the cursor in it. */
  sourceRef?: RefObject<HTMLTextAreaElement | null>;
}

/** An architecture diagram as text beside its picture; below each other where there is no room. */
export function DiagramEditor({ value, onChange, readOnly = false, dark, darkPicture = dark, accent, sourceRef }: Props) {
  const text = useRef<HTMLTextAreaElement>(null);
  const rows = useRef<(HTMLDivElement | null)[]>([]);
  const suggestions = useSuggestions({ source: text, row: (line) => rows.current[line], lineHeight: LINE, arch: true });
  const [scroll, setScroll] = useState(0);
  const lines = useMemo(() => value.split("\n").map(highlightArch), [value]);
  return (
    <>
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
        <div className={cn("min-h-0 min-w-0 flex-[2] overflow-auto p-6 transition-colors duration-300", dark && !darkPicture && "bg-white")}>
          <div className="grid min-h-full place-items-center">
            {value.trim() ? (
              <ArchView code={value} look={diagramLook(darkPicture, accent)} size={() => "11px"} noteSize="12px" />
            ) : (
              <p className="text-sm text-muted-foreground">Write a name, or an arrow like User -&gt; API, to start.</p>
            )}
          </div>
        </div>
      </div>
      </div>
      {/* Outside: a size container would shift its fixed position. */}
      {!readOnly && suggestions.list}
    </>
  );
}
