"use client";

import { useDeck } from "@/app-shell/deck-context";
import { Icon } from "@/components/common/icon";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useFileActions } from "@/hooks/use-file-actions";
import { useSync } from "@/hooks/use-sync";
import { cn } from "@/lib/utils";
import { useUi, type View } from "@/stores/ui";
import { FileTree } from "./file-tree";

/** Sidebar row; in the collapsed rail it is the icon over a short label. */
function NavItem({ label, short, icon, active, onClick, rail, disabled, spin }: { label: string; short: string; icon: string; active?: boolean; onClick: () => void; rail: boolean; disabled?: boolean; spin?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={rail ? label : undefined}
      aria-label={label}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex shrink-0 items-center rounded-lg transition-colors",
        rail ? "h-[52px] w-full flex-col justify-center gap-1 text-[11px]" : "h-9 gap-2.5 px-2.5 text-[13px]",
        active ? "bg-accent font-medium text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      <Icon name={icon} className={cn(rail ? "text-xl" : "text-lg", active && "text-blue-400", spin && "animate-spin")} />
      <span className="leading-none">{rail ? short : label}</span>
    </button>
  );
}

const NAV: [string, string, string, View][] = [
  ["Decks", "Decks", "files", "repo"],
  ["Editor", "Editor", "note-pencil", "editor"],
  ["Templates", "Templates", "squares-four", "templates"],
  ["Template studio", "Studio", "code-block", "studio"],
];

/** Navigation and repositories. Collapses to an icon rail; on phones it is a drawer. */
export function AppSidebar() {
  const { view, setView, width, sidebarOpen, set } = useUi();
  const { repo } = useDeck();
  const { newDeck } = useFileActions();
  const { sync, syncing } = useSync();
  const overlay = width <= 760;
  if (!sidebarOpen && overlay) return null;
  const rail = !sidebarOpen;
  const go = (v: View) => (v === "repo" && repo && view === "editor" ? setView(v, repo) : setView(v));
  return (
    <>
      {overlay && <div className="fixed inset-x-0 top-14 bottom-0 z-30 bg-black/60" onClick={() => set({ sidebarOpen: false })} />}
      <aside
        aria-label="Navigation"
        className={cn("flex shrink-0 flex-col border-r border-border bg-background", rail ? "w-[76px] items-stretch" : "w-60", overlay && "fixed top-14 bottom-0 left-0 z-40 w-72 shadow-2xl")}
      >
        <div className={cn("p-2.5", rail && "px-2")}>
          <Button variant="secondary" className="h-9 w-full gap-2 text-[13px]" onClick={newDeck} title="Start a blank deck" aria-label="New deck">
            <Icon name="plus" /> {!rail && "New deck"}
          </Button>
        </div>
        <nav aria-label="Main" className={cn("flex flex-col gap-0.5 px-2.5", rail && "px-2")}>
          {NAV.map(([label, short, icon, v]) => (
            <NavItem key={v} label={label} short={short} icon={icon} rail={rail} active={view === v} onClick={() => go(v)} />
          ))}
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
        <div className="flex flex-col border-t border-border p-2">
          <NavItem label={syncing ? "Syncing…" : "Sync with GitHub"} short="Sync" icon="arrows-clockwise" rail={rail} disabled={syncing} spin={syncing} onClick={() => void sync()} />
        </div>
      </aside>
    </>
  );
}
