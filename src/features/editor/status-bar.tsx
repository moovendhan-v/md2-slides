"use client";

import { Icon } from "@/components/common/icon";
import { SizeMenu } from "@/components/common/size-menu";
import { BranchSwitcher } from "@/components/shell/branch-switcher";
import { useSync } from "@/hooks/use-sync";
import { cn } from "@/lib/utils";
import { useEditor } from "@/stores/editor";
import { useSession } from "@/stores/session";
import { useUi } from "@/stores/ui";
import { useActiveSource, useWorkspace } from "@/stores/workspace";
import { ProblemsButton } from "./problems-bar";
import { useStudioHost } from "./studio-host";
import { usePages } from "./use-pages";

const ITEM = "flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2 whitespace-nowrap hover:bg-accent hover:text-foreground";
const TEXT_SIZES = [80, 90, 100, 115, 130, 150];

function SyncButton() {
  const { sync, syncing } = useSync();
  const edited = useWorkspace((s) => !!s.activeKey && s.files[s.activeKey] !== s.orig[s.activeKey]);
  const label = syncing ? "Syncing…" : edited ? "Not committed" : "Synced";
  return (
    <button type="button" disabled={syncing} onClick={() => void sync()} title="Get the latest from GitHub" aria-label={`${label}. Sync with GitHub`} className={ITEM}>
      <Icon name={syncing ? "arrows-clockwise" : edited ? "git-commit" : "check-circle"} className={cn("text-sm", syncing ? "animate-spin" : edited && "text-amber-400")} />
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

/** Along the bottom of the editor: branch and sync on the left, place and sizes on the right. */
export function StatusBar() {
  const { ownActions, editMode } = useStudioHost();
  const { on: pages, toggle } = usePages();
  const src = useActiveSource();
  const { curLine, caret } = useEditor();
  const textPct = useSession((s) => s.textPct);
  const writing = useUi((s) => s.sourceOn);
  const previewing = useUi((s) => editMode === "slides" || (s.width < 1000 ? s.pane === "preview" : s.previewOn));
  const col = caret - (src.lastIndexOf("\n", caret - 1) + 1) + 1;
  return (
    <div role="region" aria-label="Status" className="flex h-9 shrink-0 items-center gap-1 border-t border-border bg-background px-2 text-xs text-muted-foreground">
      {ownActions && (
        <>
          <BranchSwitcher className={cn(ITEM, "py-0 text-muted-foreground")} />
          <span aria-hidden className="h-4 w-px shrink-0 bg-border" />
          <SyncButton />
        </>
      )}
      <ProblemsButton className={ITEM} />
      <div className="flex-1" />
      {previewing && (
        <button type="button" aria-pressed={pages} title={pages ? "Hide the pages and show all slides below each other" : "Show one slide, with the pages along the bottom"} aria-label="Pages" onClick={toggle} className={cn(ITEM, "transition-colors", pages && "bg-accent text-foreground")}>
          <Icon name="film-strip" className="text-sm" />
          <span className="hidden sm:inline">
            Pages
          </span>
        </button>
      )}
      {writing && (
        <>
          <span className="hidden px-2 whitespace-nowrap tabular-nums sm:inline">
            Ln {curLine + 1}, Col {col}
          </span>
          <span aria-hidden className="hidden h-4 w-px shrink-0 bg-border sm:inline" />
          <SizeMenu label="Text size" value={textPct} sizes={TEXT_SIZES} onChange={(v) => useSession.getState().set({ textPct: v })} className={cn(ITEM, "hidden sm:flex")} />
        </>
      )}
    </div>
  );
}
