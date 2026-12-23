"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type { Block } from "@/engine/types";
import { blockRange } from "@/domain/source/blocks";
import { Icon } from "@/components/common/icon";
import { cn } from "@/lib/utils";
import { useEditor } from "@/stores/editor";
import { useWorkspace } from "@/stores/workspace";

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
}

const HostContext = createContext<StudioHost>({ editMode: "markdown", setEditMode: () => undefined, editModeSwitch: false, ai: true, ownActions: true });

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

/** Replace lines `start..end` of the open deck. */
function replaceLines(start: number, end: number, text: string) {
  useWorkspace.getState().updateSource((src) => {
    const lines = src.split("\n");
    lines.splice(start, end - start + 1, ...text.split("\n"));
    return lines.join("\n");
  });
}

/**
 * In "On slides" mode: the picked block's Markdown, editable in place at the top of the block
 * dialog, so a block can be rewritten and restyled without opening the Markdown.
 */
export function BlockText({ block }: { block: Block }) {
  const { editMode } = useStudioHost();
  const src = useWorkspace((s) => s.files[s.activeKey] ?? "");
  const [range] = useState(() => blockRange(src, block));
  const [text, setText] = useState(range.text);
  const [end, setEnd] = useState(range.end);
  if (editMode !== "slides") return null;
  return (
    <label className="flex flex-col gap-1.5 text-xs text-muted-foreground">
      Content
      <textarea
        value={text}
        spellCheck
        rows={Math.min(12, Math.max(2, text.split("\n").length + 1))}
        onChange={(e) => {
          const next = e.target.value;
          replaceLines(range.start, end, next);
          setText(next);
          setEnd(range.start + next.split("\n").length - 1);
        }}
        className="resize-y rounded-md border border-border bg-card px-2.5 py-2 font-mono text-[13px] leading-relaxed text-foreground outline-none focus:border-blue-500"
      />
    </label>
  );
}

/**
 * In "On slides" mode a click on a slide title opens this: the title's line, edited in place.
 * (In Markdown mode the same click moves the Markdown caret to the title instead.)
 */
export function TitleEditor() {
  const { editMode } = useStudioHost();
  const jump = useEditor((s) => s.jump);
  const [target, setTarget] = useState<{ line: number; text: string } | null>(null);
  useEffect(() => {
    if (editMode !== "slides" || !jump || useEditor.getState().pick) return;
    const ws = useWorkspace.getState();
    const text = (ws.files[ws.activeKey] ?? "").split("\n")[jump.line] ?? "";
    // Only headings and kickers; blocks open the block dialog.
    if (/^\s*(#{1,6}\s|\^\s)/.test(text)) setTarget({ line: jump.line, text });
  }, [jump, editMode]);
  if (!target) return null;
  const prefix = target.text.match(/^\s*(#{1,6}|\^)\s+/)?.[0] ?? "";
  const label = prefix.trim() === "^" ? "Kicker" : "Title";
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50" onMouseDown={(e) => e.target === e.currentTarget && setTarget(null)}>
      <form
        role="dialog"
        aria-label={`Edit ${label.toLowerCase()}`}
        className="flex w-[min(92vw,520px)] flex-col gap-3 rounded-xl border border-border bg-popover p-4 text-popover-foreground shadow-2xl"
        onSubmit={(e) => {
          e.preventDefault();
          setTarget(null);
        }}
      >
        <span className="text-[13px] font-medium">{label}</span>
        <input
          autoFocus
          defaultValue={target.text.slice(prefix.length)}
          aria-label={label}
          onChange={(e) => replaceLines(target.line, target.line, prefix + e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && setTarget(null)}
          className="h-9 rounded-md border border-border bg-card px-2.5 text-sm text-foreground outline-none focus:border-blue-500"
        />
        <div className="flex justify-end">
          <button type="submit" className="h-8 rounded-md bg-primary px-3 text-[13px] font-semibold text-primary-foreground hover:opacity-90">
            Done
          </button>
        </div>
      </form>
    </div>
  );
}
