"use client";

import { useMemo } from "react";
import type { SlideRenderOptions } from "@/components/slide/render-context";
import { useDeckActions } from "@/hooks/use-deck-actions";
import { useEditor } from "@/stores/editor";
import { useUi } from "@/stores/ui";
import { useStudioHost } from "./studio-host";

/** Interactive render options for slides shown in the editor preview. */
export function useEditRenderOpts(animate = false, seed = 0): SlideRenderOptions {
  const actions = useDeckActions();
  const selectedLine = useEditor((s) => s.pick?.line ?? -1);
  const { editMode } = useStudioHost();
  return useMemo(
    () => ({
      edit: true,
      selectedLine,
      onPick: actions.pickBlock,
      onCheck: actions.toggleCheck,
      onJump: (line: number) => useEditor.getState().jumpTo(line),
      titleHint: editMode === "slides" ? "Edit title" : "Jump to source line",
      onMedia: (i: number) => {
        actions.jumpToSlide(i);
        useUi.getState().set({ customOpen: true, customTab: "slide" });
      },
      animate,
      seed,
    }),
    [actions, selectedLine, animate, seed, editMode],
  );
}
