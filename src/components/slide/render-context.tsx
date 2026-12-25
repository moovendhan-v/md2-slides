"use client";

import { createContext, useContext } from "react";
import type { Block } from "@/engine/types";
import type { Look } from "@/domain/deck/look";
import type { SpotEditor } from "./editable";

/** Interaction + presentation options shared by every block of one slide. */
export interface SlideRenderOptions {
  /** Editor mode: blocks can be chosen, and their texts typed over. */
  edit?: boolean;
  /** A click on a block (with the row of it that was hit) or on the slide's own title, kicker or text. */
  onChoose?: (at: Chosen, slide: number) => void;
  /** Shows the texts of the slide so that they can be edited in place. */
  Text?: SpotEditor;
  /** Checklist boxes can be ticked. */
  onCheck?: (b: Block, row: number) => void;
  /** Links can be followed. */
  links?: boolean;
  onMedia?: (slideIndex: number) => void;
  /** Play entrance animations; change `seed` to replay. */
  animate?: boolean;
  seed?: number;
  /** Exports: show animated text and counters in their finished state. */
  still?: boolean;
  /** Click-to-reveal step while presenting (null = show all). */
  clicks?: number | null;
  codeStep?: number;
  prevCode?: Set<string>;
  /** Override custom HTML layouts (template studio live preview). */
  layouts?: Record<string, { html: string }>;
}

/** What is chosen on a slide: a block, one row of it (-1: a table's head) and column, or a text above the blocks. */
export interface Chosen {
  /** Line of the block, or of the slide for its title, kicker and text. */
  line: number;
  part?: "title" | "kicker" | "body";
  row?: number;
  col?: number;
}

export interface BlockEnv {
  look: Look;
  opts: SlideRenderOptions;
}

const Ctx = createContext<BlockEnv | null>(null);

export const BlockEnvProvider = Ctx.Provider;

/** Like `useBlockEnv`, for text that may also be outside a slide. */
export const useSlideOptions = () => useContext(Ctx)?.opts;

export function useBlockEnv(): BlockEnv {
  const v = useContext(Ctx);
  if (!v) throw new Error("useBlockEnv must be used inside <SlideView>");
  return v;
}
