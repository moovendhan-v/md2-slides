"use client";

import { useCallback, type ClipboardEvent as ReactClipboardEvent } from "react";
import { toast } from "sonner";
import { useDeck } from "@/app-shell/deck-context";
import { typeInto } from "@/components/editor/use-suggestions";
import { fillTable, gridChart, gridMarkdown, isPlace, limit, pasteGrid, tidy, type Grid } from "@/domain/source/paste-table";
import { insertBlock } from "@/domain/source/slide-text";
import type { Spot } from "@/domain/source/spots";
import { cellsIn } from "@/lib/clipboard-table";
import { useEditor } from "@/stores/editor";
import { useInline } from "@/stores/inline";
import { useWorkspace } from "@/stores/workspace";
import { choose, stopTyping } from "./inline/typing";

const source = () => {
  const s = useWorkspace.getState();
  return s.files[s.activeKey] ?? "";
};

/** `3 × 4`, columns first as spreadsheets count. */
const size = (g: Grid) => `${g.rows[0].length} × ${g.rows.length}`;
const leftOut = (left: string) => (left ? `${left} left out: more than fits on slides.` : undefined);

/** Take a change back, unless the deck went on since. */
const undo = (before: string, after: string) => ({
  label: "Undo",
  onClick: () => {
    if (source() !== after) return void toast("Can't undo: the deck has changed since");
    choose(null);
    useWorkspace.getState().setSource(before);
  },
});

/** The button that turns the new table into a chart. */
function asChart(grid: Grid, md: string) {
  const chart = gridChart(grid);
  return chart === null ? undefined : {
    label: "Show as chart",
    onClick: () => {
      const now = source();
      const at = now.lastIndexOf(md);
      if (at < 0) return void toast("The table has changed since");
      const next = now.slice(0, at) + chart + now.slice(at + md.length);
      choose(null);
      useWorkspace.getState().setSource(next);
      toast.success("Shown as a chart", { duration: 8000, action: { ...undo(now, next), label: "Back to table" } });
    },
  };
}

/** Put cells on a slide as a table of its own, below the block at `after` or at the end. */
function addTable(line: number, cells: Grid, after?: number) {
  const { grid, left } = limit(tidy(cells));
  const { md, what } = gridMarkdown(grid);
  const before = source();
  const added = insertBlock(before, line, md, after);
  useWorkspace.getState().setSource(added.src);
  useEditor.getState().show(added.line);
  toast.success(what === "table" ? `Table added (${size(grid)})` : what === "list" ? "List added" : "Text added", {
    duration: 8000,
    description: leftOut(left),
    action: undo(before, added.src),
    cancel: what === "table" ? asChart(grid, md) : undefined,
  });
}

/** Cells pasted while a text on the slide is typed over. False: a single cell, which is just text. */
export function pasteOnText(cells: Grid, at: Spot): boolean {
  const { grid, left } = limit(cells);
  if (grid.rows.length * grid.rows[0].length < 2) return false;
  if (at.type !== "table") {
    // One row or column could well be meant as text.
    if (grid.rows.length < 2 || grid.rows[0].length < 2) return false;
    stopTyping();
    addTable(at.line, cells, at.part === "title" || at.part === "kicker" || at.part === "body" ? undefined : at.line);
    return true;
  }
  stopTyping();
  const before = source();
  const next = fillTable(before, at.line, at.row ?? 0, at.cell ?? 0, grid.rows);
  useWorkspace.getState().setSource(next);
  toast.success(`Cells filled in (${size(grid)})`, { duration: 8000, description: leftOut(left), action: undo(before, next) });
  return true;
}

/**
 * Cells pasted into Markdown. Only those with formatting: pasting without it (Ctrl+Shift+V) is how to get the text.
 * It goes in the way typing does, so Ctrl+Z takes it back.
 */
export function pasteCells(e: ReactClipboardEvent<HTMLTextAreaElement>) {
  const cells = cellsIn(e.clipboardData, false);
  if (!cells) return;
  const { grid, left } = limit(tidy(cells));
  // One column is text as well as it is a table.
  if (grid.rows[0].length < 2) return;
  const el = e.currentTarget;
  const was = el.value;
  if (el.matches("[data-m2s-source]") && isPlace(was, el.selectionStart, el.selectionEnd)) {
    e.preventDefault();
    // Undo is the deck's own from here.
    el.blur();
    return addTable(was.slice(0, el.selectionStart).split("\n").length - 1, cells);
  }
  const next = pasteGrid(was, el.selectionStart, el.selectionEnd, grid);
  if (next === null) return;
  e.preventDefault();
  let a = 0;
  while (a < was.length && a < next.length && was[a] === next[a]) a++;
  let z = 0;
  while (z < was.length - a && z < next.length - a && was[was.length - 1 - z] === next[next.length - 1 - z]) z++;
  typeInto(el, a, was.length - z, next.slice(a, next.length - z));
  const { md } = gridMarkdown(grid);
  const chart = next.includes(md) ? asChart(grid, md) : undefined;
  if (chart || left) toast.success(`Pasted as a table (${size(grid)})`, { duration: 8000, description: leftOut(left), action: chart });
}

/** Cells pasted onto the slide in view. The function says whether there were any. */
export function usePasteTable() {
  const { deck, source: whole, current } = useDeck();
  return useCallback(
    (e: ClipboardEvent, el: Element): boolean => {
      const text = el.closest("input, textarea, [contenteditable]");
      // The page view: below the text that is being written.
      const part = !!text?.matches("[data-takes-table]");
      if (text && !part) return false;
      const cells = cellsIn(e.clipboardData, !part);
      if (!cells || (part && tidy(cells).rows[0].length < 2)) return false;
      const sl = deck.slides[current];
      e.preventDefault();
      if (sl?.imported) {
        toast.error(`This slide comes from ${sl.imported}. Open that file to change it.`);
        return true;
      }
      const line = whole.slides[sl?.sourceIndex ?? current]?.startLine ?? 0;
      const { chosen } = useInline.getState();
      const { curLine } = useEditor.getState();
      addTable(line, cells, part ? ((text as HTMLTextAreaElement).value.trim() ? curLine : undefined) : chosen && !chosen.part ? chosen.line : undefined);
      return true;
    },
    [deck, whole, current],
  );
}
