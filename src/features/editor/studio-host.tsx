"use client";

import { createContext, useContext } from "react";
import { Icon } from "@/components/common/icon";
import { cn } from "@/lib/utils";
import { useEditor } from "@/stores/editor";
import { useUi } from "@/stores/ui";

/** Edit the Markdown beside the slides, or edit on the slides themselves. */
export type EditMode = "markdown" | "slides";

/**
 * What the page hosting the studio turns on. The app uses the defaults; embeds (the React
 * package) offer the edit-mode switch and can leave out the AI tool.
 */
export interface StudioHost {
  editMode: EditMode;
  setEditMode: (mode: EditMode) => void;
  /** Show the Markdown / On slides switch in the toolbar. */
  editModeSwitch: boolean;
  /** Show the AI tool in the toolbar. */
  ai: boolean;
  /** The page around the studio has its own Export, Share and Present buttons. */
  ownActions?: boolean;
  /** Markdown is edited somewhere else (VS Code's text editor), so the Components view has no Markdown boxes. */
  sourceElsewhere?: boolean;
  /** Open the deck's Markdown at a line, wherever this host edits it. */
  editSource: (line: number) => void;
}

/** Show the Markdown pane, as text, with the caret on `line`. */
export function showSource(line: number) {
  useUi.getState().set({ sourceOn: true, pane: "editor" });
  useEditor.getState().set({ sourceView: "raw" });
  useEditor.getState().jumpTo(line);
}

const HostContext = createContext<StudioHost>({ editMode: "markdown", setEditMode: () => undefined, editModeSwitch: false, ai: true, ownActions: true, editSource: showSource });

export const StudioHostProvider = HostContext.Provider;
export const useStudioHost = () => useContext(HostContext);

const MODES: { id: EditMode; icon: string; label: string; tip: string }[] = [
  { id: "markdown", icon: "code", label: "Markdown", tip: "Edit the Markdown beside the slides" },
  { id: "slides", icon: "cursor-click", label: "On slides", tip: "Edit on the slides: click any title or block" },
];

/** First control in the toolbar, when the host offers it. */
export function EditModeSwitch() {
  const { editMode, setEditMode, editModeSwitch } = useStudioHost();
  if (!editModeSwitch) return null;
  return (
    <div className="mr-1 flex rounded-lg bg-muted/60 p-0.5" role="radiogroup" aria-label="Edit mode">
      {MODES.map((m) => (
        <button
          key={m.id}
          type="button"
          role="radio"
          aria-checked={editMode === m.id}
          aria-label={m.label}
          title={m.tip}
          onClick={() => setEditMode(m.id)}
          className={cn("flex h-7 items-center gap-1.5 rounded-md px-2 text-xs whitespace-nowrap", editMode === m.id ? "bg-blue-600 text-white" : "text-muted-foreground hover:text-foreground")}
        >
          <Icon name={m.icon} />
          {/* In a narrow toolbar only the current mode keeps its label. */}
          <span className={editMode === m.id ? undefined : "hidden @[40rem]/tb:inline"}>{m.label}</span>
        </button>
      ))}
    </div>
  );
}
