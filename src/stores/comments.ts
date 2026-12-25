import { create } from "zustand";
import type { Thread } from "@/domain/source/comments";

interface CommentsState {
  /** Who comments here. Null: this host has no name for them, and offers no comments. */
  author: string | null;
  /** What the next comment is about: a slide, or a block of it. `raw` finds the block again when lines have moved. */
  about: { slide: number; target?: number; raw?: string; what?: string; nonce: number } | null;
  /** The thread chosen on the slide or in the list. */
  active: Pick<Thread, "line" | "raw"> | null;
}

/** Comments on the slides (`domain/source/comments`). They stand in the deck; this is only what is open. */
export const useComments = create<CommentsState>(() => ({ author: null, about: null, active: null }));
