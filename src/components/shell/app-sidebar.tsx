"use client";

import { useDeck } from "@/app-shell/deck-context";
import { Icon } from "@/components/common/icon";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useFileActions } from "@/hooks/use-file-actions";
import { useSync } from "@/hooks/use-sync";
import { cn } from "@/lib/utils";
import { useUi, type View } from "@/stores/ui";
import { FileTree } from "./file-tree";

/** Sidebar row; in the rail only its icon, with the name as a tooltip. */
function NavItem({ label, icon, active, onClick, rail, disabled, spin }: { label: string; icon: string; active?: boolean; onClick: () => void; rail: boolean; disabled?: boolean; spin?: boolean }) {
  const button = (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex shrink-0 items-center rounded-lg transition-colors",
        rail ? "size-11 justify-center" : "h-9 gap-2.5 px-2.5 text-[13px]",
        active ? "bg-blue-500/15 font-medium text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      <Icon name={icon} className={cn(rail ? "text-[22px]" : "text-lg", active && "text-blue-400", spin && "animate-spin")} />
      {!rail && <span className="leading-none">{label}</span>}
    </button>
  );
  if (!rail) return button;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );
}

const NAV: [string, string, View][] = [
  ["Decks", "files", "repo"],
  ["Editor", "note-pencil", "editor"],
  ["Templates", "squares-four", "templates"],
  ["Diagram playground", "tree-structure", "playground"],
  ["Template studio", "code-block", "studio"],
];

/** Navigation and repositories. Folds to icons while a deck is open; on phones it is a drawer. */
export function AppSidebar() {
  const { view, setView, width, sidebarOpen, set, openModal, toggleSidebar } = useUi();
  const { repo } = useDeck();
  const { newDeck } = useFileActions();
  const { sync, syncing } = useSync();
  const overlay = width <= 760;
  if (!sidebarOpen && overlay) return null;
  const rail = !sidebarOpen;
  const inDeck = view === "editor" && !!repo;
  const go = (v: View) => (v === "repo" && repo && view === "editor" ? setView(v, repo) : setView(v));
  return (
    <>
      {overlay && <div className="fixed inset-x-0 top-14 bottom-0 z-30 bg-black/60" onClick={() => set({ sidebarOpen: false })} />}
      <aside
        aria-label="Navigation"
        className={cn("flex shrink-0 flex-col overflow-hidden border-r border-border bg-background transition-[width] duration-200 ease-out motion-reduce:transition-none", rail ? "w-[60px] items-center" : "w-60", overlay && "fixed top-14 bottom-0 left-0 z-40 w-72 shadow-2xl")}
      >
        {!rail && (
          <div className="p-2.5">
            <Button variant="secondary" className="h-9 w-full gap-2 text-[13px]" onClick={newDeck} title="Start a blank deck" aria-label="New deck">
              <Icon name="plus" /> New deck
            </Button>
          </div>
        )}
        <nav aria-label="Main" className={cn("flex flex-col", rail ? "gap-2 py-3" : "gap-0.5 px-2.5")}>
          {NAV.map(([label, icon, v]) => (
            <NavItem key={v} label={label} icon={icon} rail={rail} active={view === v} onClick={() => go(v)} />
          ))}
          {rail && <NavItem label="Search (⌘K)" icon="magnifying-glass" rail onClick={() => openModal("palette")} />}
          {rail && <NavItem label="New deck" icon="plus" rail onClick={newDeck} />}
        </nav>
        {rail ? (
          <div className="flex-1" />
        ) : (
          <>
            <div className="flex items-center justify-between pt-5 pr-3 pb-1.5 pl-5 text-xs font-medium text-muted-foreground">
              <span>Repositories</span>
              <button type="button" title="Choose repositories" aria-label="Choose repositories" onClick={() => set({ modal: "repos" })} className="grid size-7 place-items-center rounded-md hover:bg-accent hover:text-foreground">
                <Icon name="gear-six" className="text-base" />
              </button>
            </div>
            <ScrollArea className="min-h-0 flex-1 px-2.5">
              <FileTree />
            </ScrollArea>
          </>
        )}
        <div className={cn("flex flex-col", rail ? "gap-2 py-3" : "gap-0.5 border-t border-border p-2")}>
          {!inDeck && <NavItem label={syncing ? "Syncing…" : "Sync with GitHub"} icon="arrows-clockwise" rail={rail} disabled={syncing} spin={syncing} onClick={() => void sync()} />}
          {inDeck && <NavItem label="Profile and settings" icon="gear-six" rail={rail} onClick={() => setView("profile")} />}
          {!overlay && <NavItem label={rail ? "Show files" : "Fold to icons"} icon="sidebar-simple" rail={rail} onClick={toggleSidebar} />}
        </div>
      </aside>
    </>
  );
}
