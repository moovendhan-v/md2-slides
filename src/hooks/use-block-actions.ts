"use client";

import { useMemo } from "react";
import type { Block } from "@/engine/types";
import type { RowOptions } from "@/domain/deck/rows";
import { moveBlock, placeBlock, type Place } from "@/domain/source/arrange";
import { duplicateBlock, removeBlock, setImageArg, setFenceArg } from "@/domain/source/blocks";
import * as rows from "@/domain/source/rows";
import { insertBlock } from "@/domain/source/slide-text";
import { useEditor } from "@/stores/editor";
import { useInline } from "@/stores/inline";
import { useWorkspace } from "@/stores/workspace";
import { openSoon, stopTyping } from "@/features/editor/inline/typing";

const src = () => {
  const s = useWorkspace.getState();
  return s.files[s.activeKey] ?? "";
};
const apply = (next: string) => next !== src() && useWorkspace.getState().setSource(next);

/** What the tools beside a chosen block do. Everything can be taken back with Undo. */
export function useBlockActions() {
  return useMemo(() => {
    /** Finish what is being typed first, then change the text. */
    const change = (fn: (text: string) => string) => {
      stopTyping();
      apply(fn(src()));
    };
    const at = (row?: number, col?: number) => {
      const chosen = useInline.getState().chosen;
      if (chosen) useInline.setState({ chosen: { ...chosen, row, col } });
    };
    const land = (r: { src: string; line: number }) => {
      apply(r.src);
      useEditor.getState().show(r.line);
      useInline.setState({ chosen: { line: r.line }, source: false });
    };
    return {
      change,
      addRow: (b: Block, after: number) => {
        change((s) => rows.addRow(s, b, after));
        // An icon or picture has no text of its own; the first text is opened.
        openSoon((b.source ?? b).line, after + 1);
      },
      removeRow: (b: Block, row: number) => {
        change((s) => rows.removeRow(s, b, row));
        at(undefined);
      },
      duplicateRow: (b: Block, row: number) => {
        change((s) => rows.duplicateRow(s, b, row));
        at(row + 1);
      },
      moveRow: (b: Block, row: number, to: number) => {
        change((s) => rows.moveRow(s, b, row, to));
        at(to, useInline.getState().chosen?.col);
      },
      setRow: (b: Block, row: number, patch: { [K in keyof RowOptions]?: string | null }) => change((s) => rows.setRowOptions(s, b, row, patch)),
      setFace: (b: Block, row: number, icon: string) => change((s) => rows.setRowFace(s, b, row, icon)),
      addColumn: (b: Block, after: number) => {
        change((s) => rows.addColumn(s, b, after));
        openSoon((b.source ?? b).line, -1, "all", after + 1);
      },
      removeColumn: (b: Block, col: number) => {
        change((s) => rows.removeColumn(s, b, col));
        at(undefined);
      },
      moveColumn: (b: Block, col: number, to: number) => {
        change((s) => rows.moveColumn(s, b, col, to));
        at(useInline.getState().chosen?.row, to);
      },
      setWidths: (b: Block, widths: Record<number, number | null>) => change((s) => rows.setColumnWidths(s, b, widths)),
      setCols: (b: Block, cols: string | null) => change((s) => (cols ? setFenceArg(s, (b.source ?? b).line, "cols", cols) : dropArg(s, (b.source ?? b).line, "cols"))),
      setImage: (b: Block, key: string, v: string) => change((s) => setImageArg(s, b.line, key, v)),
      duplicate: (b: Block) => change((s) => duplicateBlock(s, b.source ?? b)),
      remove: (b: Block) => {
        change((s) => removeBlock(s, b.source ?? b));
        useInline.setState({ chosen: null });
      },
      /** To another place on the slides. It stays chosen there. */
      move: (b: Block, place: Place, target?: Block) => {
        stopTyping();
        land(moveBlock(src(), b.source ?? b, place, target));
      },
      /** A new block, where it was dropped. */
      put: (md: string, place: Place, target?: Block) => {
        stopTyping();
        land(placeBlock(src(), md, place, target));
      },
      /** Put a block on the slide at `line` and choose it. */
      insert: (line: number, md: string, after?: number) => {
        stopTyping();
        const r = insertBlock(src(), line, md, after);
        apply(r.src);
        useEditor.getState().show(r.line);
        useInline.setState({ chosen: { line: r.line }, source: false });
        return r.line;
      },
    };
  }, []);
}

const dropArg = (text: string, line: number, key: string) => {
  const L = text.split("\n");
  L[line] = L[line].replace(new RegExp(`\\s*\\b${key}=\\S+`), "");
  return L.join("\n");
};
