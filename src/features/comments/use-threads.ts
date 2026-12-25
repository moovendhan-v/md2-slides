"use client";

import { useMemo } from "react";
import { useDeck } from "@/app-shell/deck-context";
import { readComments, type Thread } from "@/domain/source/comments";
import type { Deck } from "@/engine/types";
import { useComments } from "@/stores/comments";
import { useUi } from "@/stores/ui";

export interface PlacedThread extends Thread {
  /** Where the slide it is about is shown, or -1 when it isn't. */
  index: number;
}

/** A long slide is shown as several: the part with the block, or the first. */
function indexOf(deck: Deck, t: Thread): number {
  const of = (withBlock: boolean) => deck.slides.findIndex((s) => s.startLine === t.slide && (!withBlock || (!s.imported && s.groups.some((g) => g.some((b) => b.line === t.target)))));
  const own = t.target === undefined ? -1 : of(true);
  return own >= 0 ? own : of(false);
}

const NONE: PlacedThread[] = [];

/** The comments of the open deck, in the order of the slides. */
export function useThreads(): PlacedThread[] {
  const { src, deck } = useDeck();
  const on = useComments((s) => s.author !== null);
  return useMemo(() => (on ? readComments(src).map((t) => ({ ...t, index: indexOf(deck, t) })) : NONE), [on, src, deck]);
}

/** Unresolved comments of each slide shown, by its index. */
export function useOpenCounts(): Map<number, number> {
  const threads = useThreads();
  return useMemo(() => {
    const n = new Map<number, number>();
    for (const t of threads) if (!t.done) n.set(t.index, (n.get(t.index) ?? 0) + 1);
    return n;
  }, [threads]);
}

let nonce = 0;

/** Open the comments, ready to write one about a slide or one of its blocks. */
export function startComment(about: { slide: number; target?: number; raw?: string; what?: string }) {
  useUi.getState().set({ commentsOpen: true });
  useComments.setState({ about: { ...about, nonce: ++nonce }, active: null });
}
