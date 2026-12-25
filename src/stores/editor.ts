import { create } from "zustand";
import type { Block } from "@/engine/types";

export type SourceView = "page" | "raw" | "blocks";

interface EditorState {
  curLine: number;
  /** Caret offset in the textarea (inline inserts such as `:icon:`). */
  caret: number;
  /** Block selected in the preview for restyling. */
  pick: Block | null;
  /** Request for the textarea to focus/select a line (nonce re-triggers). */
  jump: { line: number; nonce: number } | null;
  /** The same without the focus: only bring the line into view. */
  shown: { line: number; nonce: number } | null;
  insertOpen: boolean;
  /** Where the insert menu puts a block: after the one at `after`, or at the end of the slide at `line`. Null: at the caret. */
  insertInto: { line: number; after?: number } | null;
  insertAt: { x: number; y: number };
  snipHover: number;
  syntaxOpen: boolean;
  problemsOpen: boolean;
  /** How the Markdown is written: a page with its parts, plain text, or components to drag. */
  sourceView: SourceView;
  transitionPick: { index: number; x: number; y: number } | null;
  /** Bump to replay animations in focus preview / motion tab. */
  focusSeed: number;
  motionSeed: number;
  set: (patch: Partial<Omit<EditorState, "set" | "jumpTo" | "show">>) => void;
  jumpTo: (line: number) => void;
  show: (line: number) => void;
}

export const useEditor = create<EditorState>((set) => ({
  curLine: 0,
  caret: 0,
  pick: null,
  jump: null,
  shown: null,
  insertInto: null,
  insertOpen: false,
  insertAt: { x: 12, y: 110 },
  snipHover: 0,
  syntaxOpen: false,
  problemsOpen: false,
  sourceView: "raw",
  transitionPick: null,
  focusSeed: 0,
  motionSeed: 0,
  set: (patch) => set(patch),
  show: (line) => set((s) => ({ curLine: Math.max(0, line), shown: { line: Math.max(0, line), nonce: (s.shown?.nonce ?? 0) + 1 } })),
  jumpTo: (line) => set((s) => ({ curLine: Math.max(0, line), jump: { line: Math.max(0, line), nonce: (s.jump?.nonce ?? 0) + 1 } })),
}));
