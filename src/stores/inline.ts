import { create } from "zustand";
import type { Chosen } from "@/components/slide/render-context";
import type { Spot } from "@/domain/source/spots";

/** Where the caret goes when a text is opened: where it was clicked, or a place in it. */
export type Caret = { x: number; y: number } | "end" | "all" | number;

export interface Typing {
  spot: Spot;
  key: string;
  value: string;
  caret: Caret;
  /** The deck before the first letter, to go back to with Escape. */
  before: string;
  /** The deck as last written from here. */
  written: string;
}

interface InlineState {
  /** What is chosen on the slide, with its tools beside it. */
  chosen: Chosen | null;
  /** The text being typed over on the slide. */
  typing: Typing | null;
  /** The Markdown of the chosen block is open beside it. */
  source: boolean;
}

/** Editing on the slides themselves. */
export const useInline = create<InlineState>(() => ({ chosen: null, typing: null, source: false }));
