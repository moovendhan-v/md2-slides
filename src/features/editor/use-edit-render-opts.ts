"use client";

import { useMemo } from "react";
import type { Chosen, SlideRenderOptions } from "@/components/slide/render-context";
import { useDeck } from "@/app-shell/deck-context";
import { slideAtLine, slideFocusLine } from "@/domain/deck/queries";
import { rowLine } from "@/domain/source/spots";
import { useDeckActions } from "@/hooks/use-deck-actions";
import { useEditor } from "@/stores/editor";
import { useUi } from "@/stores/ui";
import { InlineText } from "./inline/inline-text";
import { choose } from "./inline/typing";

/** Render options for the slides in the editor, which are edited right there. */
export function useEditRenderOpts(animate = false, seed = 0): SlideRenderOptions {
  const actions = useDeckActions();
  const { deck, src } = useDeck();
  return useMemo(
    () => ({
      edit: true,
      Text: InlineText,
      onChoose: (at: Chosen, slide: number) => {
        choose(at);
        // The Markdown beside it goes along, without taking the focus.
        const sl = deck.slides[slide];
        if (!sl) return;
        const b = sl.groups.flat().find((x) => (x.source ?? x).line === at.line);
        if (b?.type === "image" && !b.src) useEditor.getState().set({ pick: b.source ?? b });
        const line = at.part ? (at.part === "title" ? sl.titleLine : sl.startLine) : b ? (rowLine(src.split("\n"), at.line, b.type, at.row ?? b.rowOffset ?? 0) ?? at.line) : at.line;
        // Of a long slide the page in view stays.
        useEditor.getState().show(slideAtLine(deck, line) === slide ? line : slideFocusLine(sl));
      },
      onCheck: actions.toggleCheck,
      onMedia: (i: number) => {
        actions.jumpToSlide(i);
        useUi.getState().set({ customOpen: true, customTab: "slide" });
      },
      animate,
      seed,
    }),
    [actions, deck, src, animate, seed],
  );
}
