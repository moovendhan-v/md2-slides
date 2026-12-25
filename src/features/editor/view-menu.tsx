"use client";

import { useState } from "react";
import { Icon } from "@/components/common/icon";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import type { ViewId } from "@/stores/session";
import { applyView, useView, VIEWS } from "./views";

/** x, y, width, height, and whether it is the slide. In a box of 48 × 30. */
type Box = [number, number, number, number, boolean?];
const TEXT = (x: number, w: number, from: number, n: number): Box[] => Array.from({ length: n }, (_, i) => [x, from + i * 4, i % 3 === 2 ? w * 0.6 : w, 1.4]);
const DRAWN: Record<ViewId, Box[]> = {
  document: [[3, 4, 7, 1.4], [3, 8, 7, 1.4], [3, 12, 7, 1.4], ...TEXT(14, 30, 4, 2), [14, 13, 30, 14, true]],
  split: [...TEXT(3, 17, 5, 6), [25, 8, 20, 13, true]],
  canvas: [[3, 3, 7, 5], [3, 10, 7, 5], [3, 17, 7, 5], [14, 3, 31, 16, true], ...TEXT(14, 31, 22, 2)],
  strip: [[9, 3, 30, 16, true], [9, 22, 6, 5], [17, 22, 6, 5], [25, 22, 6, 5], [33, 22, 6, 5]],
  all: [[14, 2, 20, 8, true], [14, 11.5, 20, 8, true], [14, 21, 20, 8, true]],
  components: [[4, 3, 12, 24], [18, 3, 12, 24], [32, 3, 12, 24]],
  markdown: TEXT(5, 36, 4, 6),
};

function Drawing({ id }: { id: ViewId }) {
  return (
    <svg viewBox="0 0 48 30" aria-hidden className="w-full">
      {DRAWN[id].map(([x, y, w, h, slide], i) => (
        <rect key={i} x={x} y={y} width={w} height={h} rx={h > 3 ? 1.4 : 0.7} className={slide ? "fill-blue-500/70" : "fill-muted-foreground/40"} />
      ))}
    </svg>
  );
}

/** Every way to arrange the editor, as small pictures. */
export function ViewMenu() {
  const [open, setOpen] = useState(false);
  const { now } = useView();
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger aria-label="Views" title="Other ways to arrange the editor" className="ml-1 flex h-8 shrink-0 items-center gap-1 rounded-md px-2 text-base text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-accent">
        <Icon name="layout" />
        <Icon name="caret-down" className="text-[10px]" />
      </PopoverTrigger>
      <PopoverContent align="center" className="w-[min(420px,calc(100vw-16px))] border-border bg-popover p-3">
        <div role="radiogroup" aria-label="View" className="grid grid-cols-3 gap-2">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              role="radio"
              aria-checked={now === v.id}
              title={v.tip}
              onClick={() => {
                applyView(v.id);
                setOpen(false);
              }}
              className="group flex flex-col gap-1.5 rounded-lg text-xs outline-none"
            >
              <span className={cn("block rounded-lg bg-background p-1.5 ring-1 transition-shadow group-focus-visible:ring-2 group-focus-visible:ring-ring", now === v.id ? "ring-2 ring-blue-500" : "ring-border group-hover:ring-muted-foreground/60")}>
                <Drawing id={v.id} />
              </span>
              <span className={now === v.id ? "font-medium text-foreground" : "text-muted-foreground group-hover:text-foreground"}>{v.label}</span>
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
