"use client";

import Link from "next/link";
import { useDeck } from "@/app-shell/deck-context";
import { Logo } from "@/components/brand/logo";
import { Kbd } from "@/components/common/controls";
import { Icon } from "@/components/common/icon";
import { Button } from "@/components/ui/button";
import { PaneSwitch } from "@/features/editor/editor-toolbar";
import { useDeckActions } from "@/hooks/use-deck-actions";
import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";
import { useDrafts } from "@/stores/drafts";
import { useUi } from "@/stores/ui";
import { selectChanged, useWorkspace } from "@/stores/workspace";
import { BranchSwitcher } from "./branch-switcher";
import { UserMenu } from "./user-menu";

/** Where you are on the left; what you can do with the deck (export, share, commit, present) on the right. */
export function AppHeader() {
  const { key, repo: activeRepo, path } = useDeck();
  const { view, repoView, setView, toggleSidebar, openModal } = useUi();
  const changes = useWorkspace((s) => selectChanged(s).length);
  const edited = useWorkspace((s) => !!s.activeKey && s.files[s.activeKey] !== s.orig[s.activeKey]);
  const draft = useDrafts((s) => s.status);
  const actions = useDeckActions();
  const inDeck = view === "editor" && !!key;
  // While browsing a repository, show that one, not the repository of the deck left open.
  const repo = (view === "repo" ? repoView || activeRepo : activeRepo || repoView) ?? "";
  return (
    <header className="relative flex h-14 shrink-0 items-center gap-2 border-b border-border bg-background px-3">
      <Button variant="ghost" size="icon" className="size-9 text-muted-foreground min-[761px]:hidden" onClick={toggleSidebar} aria-label="Toggle sidebar" title="Toggle sidebar">
        <Icon name="sidebar-simple" className="text-lg" />
      </Button>
      {/* Md2Magic puts its app switcher here. */}
      <span data-md2magic-slot="" className="flex shrink-0 items-center empty:hidden" />
      <Link href="/" title={`${BRAND.name} home`} className={cn("shrink-0 items-center px-1.5", inDeck ? "hidden sm:flex" : "flex")}>
        <Logo size={26} wordmark={!inDeck} />
      </Link>
      <div className="flex min-w-0 items-center gap-1.5 text-[13px]">
        {inDeck && (
          <>
            <button type="button" onClick={() => setView("repo", activeRepo)} title={`Back to all decks in ${activeRepo}`} className="hidden h-8 shrink-0 items-center rounded-md px-2 text-muted-foreground hover:bg-accent hover:text-foreground md:flex">
              {activeRepo.split("/")[1]}
            </button>
            <span aria-hidden className="hidden text-muted-foreground/60 md:inline">/</span>
            <span className="truncate font-medium" title={path}>{path.split("/").pop()}</span>
            <span
              role="status"
              className={cn("hidden shrink-0 items-center gap-1.5 pl-1.5 text-xs lg:flex", edited && draft === "failed" ? "text-amber-400" : "text-muted-foreground")}
              title={edited ? "Uncommitted edits are kept in this browser until you push them" : "Nothing to commit"}
            >
              {edited && draft === "failed" ? <><Icon name="warning" /> Draft not saved</> : edited && draft === "saving" ? "Saving…" : <><Icon name="check" /> {edited ? "Draft saved" : "Saved"}</>}
            </span>
          </>
        )}
        {!inDeck && repo && <span className="hidden truncate pl-2 text-muted-foreground lg:inline">{repo}</span>}
        {!inDeck && repo && <BranchSwitcher repoId={repo} className="ml-1 hidden h-7 rounded-md bg-muted lg:inline-flex" />}
      </div>
      <div className="flex-1" />
      {inDeck && (
        // In the middle of the window where there is room, else in the row.
        <div className="shrink-0 lg:absolute lg:left-1/2 lg:-translate-x-1/2">
          <PaneSwitch />
        </div>
      )}
      {!inDeck && <button
        type="button"
        onClick={() => openModal("palette")}
        aria-label="Search files and commands"
        className={cn("hidden h-9 items-center gap-2 rounded-lg bg-muted px-3 text-[13px] whitespace-nowrap text-muted-foreground hover:bg-accent hover:text-foreground md:flex", "w-64")}
      >
        <Icon name="magnifying-glass" />
        <span className="flex-1 text-left">Search</span>
        <Kbd>⌘K</Kbd>
      </button>}
      {inDeck && (
        <>
          <Button variant="ghost" className="hidden h-9 gap-1.5 px-2.5 text-[13px] md:inline-flex" aria-label="Export" title="Export as HTML presentation, PDF, PowerPoint or Markdown" onClick={() => openModal("export")}>
            <Icon name="export" /> <span className="hidden xl:inline">Export</span>
          </Button>
          <Button variant="ghost" className="h-9 gap-1.5 px-2.5 text-[13px]" title="Share a view-only link" aria-label="Share" onClick={() => openModal("share")}>
            <Icon name="share-network" /> <span className="hidden xl:inline">Share</span>
          </Button>
        </>
      )}
      <Button
        variant="outline"
        className={cn("h-9 gap-1.5 border-input bg-transparent px-3 text-[13px]", !changes && "text-muted-foreground")}
        onClick={() => openModal("commit")}
        title={changes ? `${changes} edited file${changes === 1 ? "" : "s"} to commit (⌘S)` : "No changes to commit"}
        aria-label={changes ? `Commit ${changes} change${changes === 1 ? "" : "s"}` : "Commit"}
      >
        <Icon name="git-commit" />
        <span className="hidden sm:inline">Commit</span>
        {changes > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-amber-400 px-1 text-[11px] font-bold text-black">{changes}</span>}
      </Button>
      {inDeck && (
        <Button className="h-9 gap-1.5 px-3.5 text-[13px] font-semibold" title="Present from this slide (⌘↵)" aria-label="Present" onClick={() => actions.present()}>
          <Icon name="play" /> <span className="hidden sm:inline">Present</span>
        </Button>
      )}
      {!inDeck && (
        <span className="ml-1 flex">
          <UserMenu />
        </span>
      )}
    </header>
  );
}
