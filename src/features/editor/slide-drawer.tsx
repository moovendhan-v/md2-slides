"use client";

import { useRef, useState } from "react";
import { parseOutline } from "@/domain/source/outline";
import { slideIndexAt } from "@/domain/source/slide-text";
import { Icon } from "@/components/common/icon";
import { cn } from "@/lib/utils";
import { useEditor } from "@/stores/editor";
import { useSession } from "@/stores/session";
import { useActiveSource } from "@/stores/workspace";
import { CodeArea } from "./code-area";
import { NotesBox } from "./notes-box";
import { useHeld } from "./use-lines";

const clamp = (h: number) => Math.round(Math.max(110, Math.min(innerHeight * 0.6, h)));

/** Under the large slide: its own Markdown, or its speaker notes. */
export function SlideDrawer() {
  const { drawer: open, drawerHeight, set } = useSession();
  const [tab, setTab] = useState<"markdown" | "notes">("markdown");
  const src = useActiveSource();
  const curLine = useEditor((s) => s.curLine);
  const setEditor = useEditor((s) => s.set);
  const lines = useHeld<string>();
  const from = useRef<{ y: number; h: number } | null>(null);
  const slides = parseOutline(src).slides;
  const slide = slides[slideIndexAt(src, curLine)];
  if (!slide) return null;
  // The blank lines before the next `---` are not worth a number.
  const at = { start: slide.line, count: Math.max(1, slide.lines.findLastIndex((l) => l.trim()) + 1) };
  const now = lines.held ?? at;
  const text = src.split("\n").slice(now.start, now.start + now.count).join("\n");
  const pick = (id: typeof tab) => {
    setTab(id);
    if (!open) set({ drawer: true });
  };
  return (
    <section aria-label="This slide" className="relative flex shrink-0 flex-col border-t border-border bg-background" style={{ height: open ? drawerHeight : undefined }}>
      {open && (
        <div
          role="separator" aria-orientation="horizontal" aria-label="Resize the panel" aria-valuenow={drawerHeight} tabIndex={0} title="Drag to resize"
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            from.current = { y: e.clientY, h: drawerHeight };
          }}
          onPointerMove={(e) => from.current && e.currentTarget.hasPointerCapture(e.pointerId) && set({ drawerHeight: clamp(from.current.h + from.current.y - e.clientY) })}
          onKeyDown={(e) => {
            const d = e.key === "ArrowUp" ? 20 : e.key === "ArrowDown" ? -20 : 0;
            if (!d) return;
            e.preventDefault();
            set({ drawerHeight: clamp(drawerHeight + d) });
          }}
          className="group absolute inset-x-0 -top-1.5 z-10 flex h-3 cursor-row-resize touch-none items-center justify-center outline-none"
        >
          <span className="h-1 w-10 rounded-full bg-muted-foreground/40 transition-colors group-hover:bg-blue-500 group-focus-visible:bg-blue-500" />
        </div>
      )}
      <div className="flex h-10 shrink-0 items-center gap-1 px-3">
        <div role="tablist" aria-label="This slide" className="flex h-full gap-4 text-[13px]">
          {([["markdown", "Markdown"], ["notes", "Speaker notes"]] as const).map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={open && tab === id} onClick={() => pick(id)} className={cn("border-b-2 px-1 outline-none focus-visible:text-foreground", open && tab === id ? "border-blue-500 text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>
              {label}
            </button>
          ))}
        </div>
        <button type="button" aria-expanded={open} aria-label={open ? "Fold the panel" : "Open the panel"} title={open ? "Fold" : "Open"} onClick={() => set({ drawer: !open })} className="ml-auto grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground">
          <Icon name={open ? "caret-down" : "caret-up"} />
        </button>
      </div>
      {open && (
        <div className="min-h-0 flex-1 overflow-y-auto">
          {tab === "notes" ? (
            <NotesBox line={slide.line} className="min-h-full px-4 py-2" />
          ) : (
            <CodeArea
              value={text}
              label="Markdown of this slide"
              onChange={(v) => lines.write("slide", at, v)}
              onFocus={() => lines.hold("slide", at)}
              onBlur={lines.release}
              onLine={(l) => lines.caret(now, l)}
              onSlash={(p, l) => {
                lines.caret(now, l);
                setEditor({ insertOpen: true, insertInto: null, insertAt: p });
              }}
            />
          )}
        </div>
      )}
    </section>
  );
}
