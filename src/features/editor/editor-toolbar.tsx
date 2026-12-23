"use client";

import { useState, type ReactNode } from "react";
import { useDeck } from "@/app-shell/deck-context";
import { Icon } from "@/components/common/icon";
import { IconPicker } from "@/components/common/icon-picker";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useDeckActions } from "@/hooks/use-deck-actions";
import { cn } from "@/lib/utils";
import { useAi } from "@/stores/ai";
import { EditModeSwitch, useStudioHost } from "./studio-host";
import { useEditor } from "@/stores/editor";
import { pref, useSession } from "@/stores/session";
import { useIsNarrow, useUi } from "@/stores/ui";
import { StyleCatalogModal } from "./style-catalog-modal";

/**
 * The toolbar is a size container (`@container/tb`): labels follow its width, not the window's, so
 * the studio fits when a host page embeds it beside its own sidebar. Below 58rem only the main tools
 * keep a label, and below 40rem only icons (each keeps its aria-label and tooltip).
 */
const LABEL = "hidden @[40rem]/tb:inline";
const LABEL_WIDE = "hidden @[58rem]/tb:inline";

function Tool({ icon, label, tip, onClick, active, wide, children }: { icon: string; label: string; tip: string; onClick: (e: React.MouseEvent<HTMLButtonElement>) => void; active?: boolean; wide?: boolean; children?: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" onClick={onClick} aria-label={label} className={cn("flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-[13px] whitespace-nowrap text-foreground/85 hover:bg-accent", active && "bg-accent text-foreground")}>
          <Icon name={icon} />
          <span className={wide ? LABEL_WIDE : LABEL}>{label}</span>
          {children}
        </button>
      </TooltipTrigger>
      <TooltipContent>{tip}</TooltipContent>
    </Tooltip>
  );
}

function ViewToggle({ icon, label, on, onClick, labelled }: { icon: string; label: string; on: boolean; onClick: () => void; labelled?: boolean }) {
  return (
    <button type="button" title={label} aria-label={label} aria-pressed={on} onClick={onClick} className={cn("flex h-7 items-center gap-1.5 rounded-md px-2 text-xs whitespace-nowrap", on ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground")}>
      <Icon name={icon} />
      <span className={labelled ? undefined : LABEL_WIDE}>{label}</span>
    </button>
  );
}

/** Top of the Markdown pane: edit it as text or as draggable blocks. */
export function SourceHeader() {
  const { sourceView, set } = useEditor();
  return (
    <div className="flex h-11 shrink-0 items-center border-b border-border px-3">
      <div className="flex rounded-lg bg-muted/60 p-0.5" role="group" aria-label="Source view">
        <ViewToggle labelled icon="code" label="Markdown" on={sourceView === "raw"} onClick={() => set({ sourceView: "raw" })} />
        <ViewToggle labelled icon="squares-four" label="Components" on={sourceView === "blocks"} onClick={() => set({ sourceView: "blocks", insertOpen: false })} />
      </div>
    </div>
  );
}

/** Write / Split / Slides: one switch for which panes are open (phones show one at a time). */
function PaneSwitch() {
  const narrow = useIsNarrow();
  const { sourceOn, previewOn, pane, set } = useUi();
  const mode = narrow ? pane : !sourceOn ? "preview" : previewOn ? "split" : "editor";
  return (
    <div className="flex shrink-0 rounded-lg bg-muted/60 p-0.5" role="group" aria-label="Layout">
      <ViewToggle icon="text-align-left" label="Write" on={mode === "editor"} onClick={() => set({ sourceOn: true, previewOn: false, pane: "editor" })} />
      {!narrow && <ViewToggle icon="columns" label="Split" on={mode === "split"} onClick={() => set({ sourceOn: true, previewOn: true })} />}
      <ViewToggle icon="presentation" label="Slides" on={mode === "preview"} onClick={() => set({ sourceOn: false, previewOn: true, pane: "preview" })} />
    </div>
  );
}

const Divider = () => <span className="mx-1.5 h-5 w-px shrink-0 bg-border" />;

/** Add content on the left, change the view on the right; occasional tools are under More. */
export function EditorToolbar() {
  const { deck } = useDeck();
  const actions = useDeckActions();
  const { stripOn, customOpen, set, openModal } = useUi();
  const { insertOpen, syntaxOpen, set: setEditor } = useEditor();
  const [stylesOpen, setStylesOpen] = useState(false);
  const host = useStudioHost();
  const wrap = useSession((s) => pref(s.prefs, "wrapLines", true));
  const slides = deck.slides.length;
  return (
    <div role="toolbar" aria-label="Editor" className="@container/tb flex h-12 shrink-0 items-center gap-0.5 overflow-x-auto border-b border-border bg-background px-2">
      <StyleCatalogModal open={stylesOpen} onOpenChange={setStylesOpen} />
      <EditModeSwitch />
      <Tool icon="plus" label="Slide" tip="Add a slide after this one" onClick={() => openModal("newSlide")} />
      <Tool
        icon="plus-square"
        label="Insert"
        tip="Insert a block (or type / on an empty line)"
        active={insertOpen}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setEditor({ insertOpen: !insertOpen, syntaxOpen: false, insertAt: { x: r.left, y: r.bottom + 6 } });
        }}
      >
        <Icon name="caret-down" className="text-[10px] text-muted-foreground" />
      </Tool>
      <IconPicker onSelect={(name) => actions.insertInline(`:${name}:`)}>
        <button type="button" title="Insert an icon at the cursor (:name:)" aria-label="Icon" className="flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-[13px] text-foreground/85 hover:bg-accent">
          <Icon name="smiley" />
          <span className={LABEL_WIDE}>Icon</span>
        </button>
      </IconPicker>
      {host.ai && <Tool icon="sparkle" wide label="AI" tip="Generate slides with AI" onClick={() => { useAi.getState().set({ phase: "idle" }); openModal("ai"); }} />}
      <DropdownMenu>
        <DropdownMenuTrigger aria-label="More tools" className="flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-[13px] text-foreground/85 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-accent">
          <Icon name="dots-three" className="text-lg" />
          <span className={LABEL_WIDE}>More</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-60">
          <DropdownMenuItem onClick={() => setStylesOpen(true)}>
            <Icon name="palette" /> Block styles gallery
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => { set({ sourceOn: true, pane: "editor" }); setEditor({ syntaxOpen: !syntaxOpen, insertOpen: false }); }}>
            <Icon name="book-open" /> {syntaxOpen ? "Hide" : "Show"} Markdown syntax help
          </DropdownMenuItem>
          <DropdownMenuItem onClick={actions.format}>
            <Icon name="magic-wand" /> Tidy up whitespace
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => useSession.getState().togglePref("wrapLines", true)}>
            <Icon name="text-align-left" /> {wrap ? "Don't wrap" : "Wrap"} long lines
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => set({ stripOn: !stripOn })}>
            <Icon name="film-strip" /> {stripOn ? "Hide" : "Show"} slide strip
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => openModal("export")}>
            <Icon name="export" /> Export…
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <div className="flex-1" />
      <span className="hidden px-2 text-xs whitespace-nowrap text-muted-foreground @[72rem]/tb:inline">
        {slides} {slides === 1 ? "slide" : "slides"}
      </span>
      {host.editMode !== "slides" && <PaneSwitch />}
      <Divider />
      <Tool icon="paint-brush" label="Design" tip="Theme, fonts, backgrounds and motion" active={customOpen} onClick={() => set({ customOpen: !customOpen })} />
      {!host.ownActions && (
        <>
          <Tool wide icon="share-network" label="Share" tip="Share a view-only link" onClick={() => openModal("share")} />
          <Button size="sm" className="ml-1 h-8 gap-1.5 bg-blue-600 text-[13px] font-semibold text-white hover:bg-blue-500" onClick={() => actions.present()}>
            <Icon name="play" /> Present
          </Button>
        </>
      )}
    </div>
  );
}
