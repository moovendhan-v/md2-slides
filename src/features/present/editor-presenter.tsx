"use client";

import { useDeckActions } from "@/hooks/use-deck-actions";
import { Presenter, type PresenterMode } from "./presenter";

/** The presenter where the deck can be edited: boxes ticked while presenting are saved in the Markdown. */
export function EditorPresenter({ mode }: { mode?: PresenterMode }) {
  return <Presenter mode={mode} onCheck={useDeckActions().toggleCheck} />;
}
