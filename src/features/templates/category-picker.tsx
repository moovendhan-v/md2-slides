"use client";

import { useState } from "react";
import { Icon } from "@/components/common/icon";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const GROUPS: [string, Record<string, string>][] = [
  ["Software", { Developer: "code", Engineering: "wrench", Frontend: "browser", Backend: "hard-drives", API: "plugs-connected", Database: "database", Cloud: "cloud", DevOps: "infinity", Security: "shield-check", Testing: "flask", Architecture: "tree-structure", Technology: "cpu", Code: "file-code", Debugging: "bug", AI: "robot", Data: "chart-bar" }],
  ["Work", { Business: "briefcase", Company: "buildings", Product: "package", Strategy: "strategy", Marketing: "megaphone", Client: "handshake", Pitch: "rocket-launch", Plan: "calendar-check", Process: "arrows-clockwise", Research: "magnifying-glass", Education: "graduation-cap", Events: "ticket", Nonprofit: "heart", People: "users-three", Personal: "user", Portfolio: "folder-user" }],
  ["Kinds of slides", { Title: "text-h-one", Agenda: "list-numbers", Charts: "chart-line-up", Diagrams: "flow-arrow", Timeline: "path", Comparison: "columns", Features: "sparkle", Quote: "quotes", Text: "text-align-left", Media: "image", Structure: "layout", Navigation: "compass", Closing: "flag-checkered", Creative: "palette", Design: "paint-brush" }],
];
const ICONS: Record<string, string> = Object.assign({}, ...GROUPS.map(([, g]) => g));
const iconOf = (category: string) => ICONS[category] ?? "tag";

/** Choose one kind of template from tiles, instead of a long menu. `All` is every kind. */
export function CategoryPicker({ categories, value, onChange }: { categories: string[]; value: string; onChange: (category: string) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const pick = (category: string) => {
    onChange(category);
    setOpen(false);
  };
  const words = q.trim().toLowerCase();
  const match = categories.filter((c) => c.toLowerCase().includes(words));
  const sections: [string, string[]][] = [...GROUPS.map(([name, g]): [string, string[]] => [name, match.filter((c) => Object.hasOwn(g, c))]), ["More", match.filter((c) => !ICONS[c])]];
  const shown = sections.filter(([, list]) => list.length);
  const on = value !== "All";

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        setQ("");
      }}
    >
      <div className={cn("flex h-9 items-center rounded-lg border text-[13px]", on ? "border-blue-500/70 bg-blue-500/15" : "border-border")}>
        <DialogTrigger asChild>
          <button type="button" aria-label={on ? `Category: ${value}` : "Category"} className={cn("flex h-full items-center gap-2 rounded-lg px-3", !on && "hover:bg-accent")}>
            <Icon name={on ? iconOf(value) : "squares-four"} className="text-base text-blue-400" />
            {on ? value : "All categories"}
            {!on && <Icon name="caret-down" className="text-xs text-muted-foreground" />}
          </button>
        </DialogTrigger>
        {on && (
          <button type="button" aria-label="Show all categories" title="Show all" onClick={() => onChange("All")} className="mr-1 grid size-7 place-items-center rounded text-muted-foreground hover:text-foreground">
            <Icon name="x" />
          </button>
        )}
      </div>
      <DialogContent className="flex max-h-[min(640px,calc(100dvh-2rem))] flex-col gap-3 sm:max-w-2xl">
        <DialogTitle>Choose a category</DialogTitle>
        <DialogDescription className="sr-only">Show only templates of one kind</DialogDescription>
        <label className="flex h-10 shrink-0 items-center gap-2.5 rounded-lg border border-border bg-background px-3 focus-within:border-ring">
          <Icon name="magnifying-glass" className="text-muted-foreground" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && shown[0] && pick(shown[0][1][0])} placeholder="Search categories" aria-label="Search categories" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
        </label>
        <div className="-mx-1 flex min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain px-1 pb-1">
          {!words && <Tile name="All categories" icon="squares-four" on={!on} wide onClick={() => pick("All")} />}
          {shown.map(([name, list]) => (
            <section key={name} aria-label={name} className="flex flex-col gap-2">
              <h3 className="text-xs font-medium text-muted-foreground">{name}</h3>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-2">
                {list.map((c) => <Tile key={c} name={c} icon={iconOf(c)} on={c === value} onClick={() => pick(c)} />)}
              </div>
            </section>
          ))}
          {!shown.length && <p className="py-8 text-center text-sm text-muted-foreground">No category matches “{q}”</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Tile({ name, icon, on, wide, onClick }: { name: string; icon: string; on: boolean; wide?: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={cn("flex h-12 items-center gap-2.5 rounded-lg border px-3 text-left text-[13px] font-medium transition-colors", wide && "w-full shrink-0", on ? "border-blue-500 bg-blue-500/15" : "border-border hover:border-blue-500/60 hover:bg-accent")}>
      <Icon name={icon} className="text-xl text-blue-400" />
      <span className="truncate">{name}</span>
    </button>
  );
}
