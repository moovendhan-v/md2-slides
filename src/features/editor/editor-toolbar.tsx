"use client";

import { useState, type ReactNode } from "react";
import { Icon } from "@/components/common/icon";
import { IconPicker } from "@/components/common/icon-picker";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useDeckActions } from "@/hooks/use-deck-actions";
import { cn } from "@/lib/utils";
import { useAi } from "@/stores/ai";
import { EditModeSwitch, useStudioHost } from "./studio-host";
import { useEditor, type SourceView } from "@/stores/editor";
import { ViewMenu } from "./view-menu";
import { applyView, setSourceView, useView } from "./views";
import { pref, useSession } from "@/stores/session";
import { useIsNarrow, useUi } from "@/stores/ui";
import { useInline } from "@/stores/inline";
import { usePages } from "./use-pages";
import { StyleCatalogModal } from "./style-catalog-modal";

/**
 * The toolbar is a size container (`@container/tb`): labels follow its width, not the window's, so
 * the studio fits when a host page embeds it beside its own sidebar. Below 58rem only the main tools
 * keep a label, and below 40rem only icons (each keeps its aria-label and tooltip).
 */
const LABEL = "hidden @[40rem]/tb:inline";
const LABEL_WIDE = "hidden @[58rem]/tb:inline";

function Tool({ icon, label, tip, onClick, active, wide, labelClass, children }: { icon: string; label: string; tip: string; onClick: (e: React.MouseEvent<HTMLButtonElement>) => void; active?: boolean; wide?: boolean; labelClass?: string; children?: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" onClick={onClick} aria-label={label} className={cn("flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-[13px] whitespace-nowrap text-foreground/85 hover:bg-accent", active && "bg-accent text-foreground")}>
          <Icon name={icon} />
          <span className={labelClass ?? (wide ? LABEL_WIDE : LABEL)}>{label}</span>
          {children}
        </button>
      </TooltipTrigger>
      <TooltipContent>{tip}</TooltipContent>
    </Tooltip>
  );
}

function ViewToggle({ icon, label, on, onClick, inHeader }: { icon: string; label: string; on: boolean; onClick: () => void; inHeader?: boolean }) {
  return (
    <button type="button" title={label} aria-label={label} aria-pressed={on} onClick={onClick} className={cn("flex h-7 items-center gap-1.5 rounded-md px-2 text-xs whitespace-nowrap", inHeader && "h-8 lg:px-4 lg:text-[13px]", on ? "bg-blue-500/20 text-foreground" : "text-muted-foreground hover:text-foreground")}>
      <Icon name={icon} className={inHeader ? "lg:hidden" : undefined} />
      <span className={inHeader ? "hidden lg:inline" : LABEL_WIDE}>{label}</span>
    </button>
  );
}

/** Write / Split / Slides: one switch for which panes are open (phones show one at a time). */
export function PaneSwitch() {
  const narrow = useIsNarrow();
  const inHeader = useStudioHost().ownActions;
  const { sourceOn, previewOn, pane, set } = useUi();
  const view = useView();
  const mode = narrow ? pane : !sourceOn ? "preview" : previewOn ? "split" : "editor";
  return (
    <div className="flex shrink-0 items-center">
    <div className="flex shrink-0 rounded-lg p-0.5 ring-1 ring-border ring-inset" role="group" aria-label="Layout">
      <ViewToggle inHeader={inHeader} icon="text-align-left" label="Write" on={mode === "editor"} onClick={() => (narrow ? set({ sourceOn: true, pane: "editor" }) : applyView(view.write))} />
      {!narrow && <ViewToggle inHeader={inHeader} icon="columns" label="Split" on={mode === "split"} onClick={() => applyView("split")} />}
      <ViewToggle inHeader={inHeader} icon="presentation" label="Slides" on={mode === "preview"} onClick={() => (narrow ? set({ previewOn: true, pane: "preview" }) : applyView(view.slides))} />
    </div>
      {!narrow && <ViewMenu />}
    </div>
  );
}

/** Text is inserted at the caret; everywhere else a new block goes after the one chosen, or at the end of the slide. */
export function insertPlace() {
  const { sourceView, curLine } = useEditor.getState();
  const { sourceOn, pane, width } = useUi.getState();
  if (sourceView === "raw" && (width < 1000 ? pane === "editor" : sourceOn)) return null;
  const chosen = useInline.getState().chosen;
  return { line: curLine, after: chosen && !chosen.part ? chosen.line : undefined };
}

const Divider = () => <span className="mx-1.5 h-5 w-px shrink-0 bg-border" />;

/** Things to add, and the occasional tools under "More". */
function EditTools({ compact }: { compact?: boolean }) {
  const actions = useDeckActions();
  const openModal = useUi((s) => s.openModal);
  const { insertOpen, syntaxOpen, set: setEditor } = useEditor();
  const [stylesOpen, setStylesOpen] = useState(false);
  const { ai } = useStudioHost();
  const { on: pages, toggle: togglePages } = usePages();
  const wrap = useSession((s) => pref(s.prefs, "wrapLines", true));
  const label = compact ? "sr-only" : LABEL_WIDE;
  return (
    <>
      <StyleCatalogModal open={stylesOpen} onOpenChange={setStylesOpen} />
      <Tool icon={compact ? "file-plus" : "plus"} label="Slide" wide={compact} tip="Add a slide after this one" onClick={() => openModal("newSlide")} />
      <Tool
        icon={compact ? "plus" : "plus-square"}
        label="Insert"
        labelClass={compact ? "hidden @[28rem]/tb:inline" : undefined}
        tip="Insert a block (or type / on an empty line)"
        active={insertOpen}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setEditor({ insertOpen: !insertOpen, syntaxOpen: false, insertAt: { x: r.left, y: r.bottom + 6 }, insertInto: insertPlace() });
        }}
      >
        <Icon name="caret-down" className="text-[10px] text-muted-foreground" />
      </Tool>
      <IconPicker onSelect={(name) => actions.insertInline(`:${name}:`)}>
        <button type="button" title="Insert an icon at the cursor (:name:)" aria-label="Icon" className="flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-[13px] text-foreground/85 hover:bg-accent">
          <Icon name="smiley" />
          <span className={label}>Icon</span>
        </button>
      </IconPicker>
      {ai && <Tool icon="sparkle" wide label="AI" tip="Generate slides with AI" onClick={() => { useAi.getState().set({ phase: "idle" }); openModal("ai"); }} />}
      <DropdownMenu>
        <DropdownMenuTrigger aria-label="More tools" title="More tools" className="flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-[13px] text-foreground/85 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-accent">
          <Icon name="dots-three" className="text-lg" />
          <span className={label}>More</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align={compact ? "end" : "start"} className="w-60">
          <DropdownMenuItem onClick={() => setStylesOpen(true)}>
            <Icon name="palette" /> Block styles gallery
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => { useUi.getState().set({ sourceOn: true, pane: "editor" }); setEditor({ syntaxOpen: !syntaxOpen, insertOpen: false }); }}>
            <Icon name="book-open" /> {syntaxOpen ? "Hide" : "Show"} Markdown syntax help
          </DropdownMenuItem>
          <DropdownMenuItem onClick={actions.format}>
            <Icon name="magic-wand" /> Tidy up whitespace
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => useSession.getState().togglePref("wrapLines", true)}>
            <Icon name="text-align-left" /> {wrap ? "Don't wrap" : "Wrap"} long lines
          </DropdownMenuItem>
          <DropdownMenuItem onClick={togglePages}>
            <Icon name={pages ? "rows" : "film-strip"} /> {pages ? "Show all slides below each other" : "Show pages along the bottom"}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => openModal("export")}>
            <Icon name="export" /> Export…
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}

const SOURCE_VIEWS = [
  { id: "page", label: "Page", icon: "article", hint: "Slide by slide" },
  { id: "raw", label: "Markdown", icon: "code", hint: "Text" },
  { id: "blocks", label: "Components", icon: "squares-four", hint: "Drag and drop" },
] as const;

/** Top of the Markdown pane: edit it as text or as draggable blocks, and (in the app) add to it. */
export function SourceHeader() {
  const { sourceView } = useEditor();
  const { ownActions } = useStudioHost();
  const now = SOURCE_VIEWS.find((v) => v.id === sourceView)!;
  return (
    <div role={ownActions ? "toolbar" : undefined} aria-label={ownActions ? "Editor" : undefined} className="@container/tb flex h-12 shrink-0 items-center gap-0.5 overflow-x-auto border-b border-border px-2">
      <DropdownMenu>
        <DropdownMenuTrigger aria-label={`Edit as ${now.label}`} title="As a page, as text, or as components you can drag" className="flex h-8 shrink-0 items-center gap-2 rounded-md px-2.5 text-[13px] font-medium outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
          <Icon name={now.icon} className="text-muted-foreground" /> {now.label}
          <Icon name="caret-down" className="text-[10px] text-muted-foreground" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64">
          <DropdownMenuRadioGroup value={sourceView} onValueChange={(v) => setSourceView(v as SourceView)}>
            {SOURCE_VIEWS.map((v) => (
              <DropdownMenuRadioItem key={v.id} value={v.id}>
                <Icon name={v.icon} /> {v.label}
                <span className="ml-auto text-xs text-muted-foreground">{v.hint}</span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <div className="flex-1" />
      {ownActions && <EditTools compact />}
    </div>
  );
}

/** Where the studio is embedded in another page: everything in one bar, as there is no header of ours above it. */
export function EditorToolbar() {
  const actions = useDeckActions();
  const openModal = useUi((s) => s.openModal);
  const { editMode } = useStudioHost();
  return (
    <div role="toolbar" aria-label="Editor" className="@container/tb flex h-12 shrink-0 items-center gap-0.5 overflow-x-auto border-b border-border bg-background px-2">
      <EditModeSwitch />
      <EditTools />
      <div className="flex-1" />
      {editMode !== "slides" && <PaneSwitch />}
      <Divider />
      <Tool wide icon="share-network" label="Share" tip="Share a view-only link" onClick={() => openModal("share")} />
      <Button size="sm" className="ml-1 h-8 gap-1.5 bg-blue-600 text-[13px] font-semibold text-white hover:bg-blue-500" onClick={() => actions.present()}>
        <Icon name="play" /> Present
      </Button>
    </div>
  );
}
