"use client";

import type { ComponentType } from "react";
import { Icon } from "@/components/common/icon";
import { cn } from "@/lib/utils";
import { useUi, type CustomTab } from "@/stores/ui";
import { CanvasTab } from "./canvas-tab";
import { DeckTab } from "./deck-tab";
import { MotionTab } from "./motion-tab";
import { SlideTab } from "./slide-tab";
import { StyleTab } from "./style-tab";
import { TypeTab } from "./type-tab";

/** Tab registry — add a customizer section by adding one entry. */
const TABS: { id: CustomTab; label: string; icon: string; C: ComponentType }[] = [
  { id: "style", label: "Theme", icon: "palette", C: StyleTab },
  { id: "canvas", label: "Canvas", icon: "frame-corners", C: CanvasTab },
  { id: "type", label: "Fonts", icon: "text-aa", C: TypeTab },
  { id: "slide", label: "Slide", icon: "layout", C: SlideTab },
  { id: "motion", label: "Motion", icon: "film-strip", C: MotionTab },
  { id: "deck", label: "Deck", icon: "stack", C: DeckTab },
];

export function CustomizePanel({ overlay }: { overlay: boolean }) {
  const { customTab, set } = useUi();
  const Active = TABS.find((t) => t.id === customTab)?.C ?? StyleTab;
  return (
    <aside
      className={cn(
        "ui-from-right flex w-[300px] shrink-0 flex-col border-l border-border bg-background",
        overlay && "absolute inset-y-0 right-0 z-30 shadow-[0_0_0_9999px_rgba(0,0,0,.5)]",
      )}
    >
      <div className="flex h-11 shrink-0 items-center justify-between border-b border-border pr-2 pl-3">
        <span className="text-[13px] font-semibold">Design</span>
        <span className="flex items-center gap-2 text-[11px] text-muted-foreground">
          <span title="Design settings are written to the front matter of your Markdown file">Saved in the deck file</span>
          <button type="button" onClick={() => set({ customOpen: false })} className="grid size-7 place-items-center rounded-md text-base text-muted-foreground hover:bg-accent hover:text-foreground" aria-label="Close design panel">
            <Icon name="x" />
          </button>
        </span>
      </div>
      <div className="flex shrink-0 gap-0.5 border-b border-border p-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => set({ customTab: t.id })}
            aria-pressed={customTab === t.id}
            className={cn("flex h-12 flex-1 flex-col items-center justify-center gap-1 rounded-md text-[11px]", customTab === t.id ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground")}
          >
            <Icon name={t.icon} className="text-lg" />
            <span className="leading-none">{t.label}</span>
          </button>
        ))}
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-3 pb-10">
        <Active />
      </div>
    </aside>
  );
}
