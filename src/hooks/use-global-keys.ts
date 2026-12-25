"use client";

import { useEffect } from "react";
import { useDeck } from "@/app-shell/deck-context";
import { usePushChanges } from "@/features/commit/use-push-changes";
import { startComment } from "@/features/comments/use-threads";
import { useComments } from "@/stores/comments";
import { useEditor } from "@/stores/editor";
import { useHistory } from "@/stores/history";
import { pref, useSession } from "@/stores/session";
import { usePresent } from "@/stores/present";
import { useUi } from "@/stores/ui";
import { isTyping, usePresenterKeys } from "./use-presenter-keys";

/** App-wide shortcuts: ⌘K palette, ⌘S commit, ⌘↵ present, ⌘⌥M comment, ? shortcuts, Esc — plus the presenter keys. */
export function useGlobalKeys() {
  const { deck, current } = useDeck();
  const { push } = usePushChanges();
  usePresenterKeys();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const ui = useUi.getState();
      const k = e.key.toLowerCase();
      if (mod && k === "k") {
        e.preventDefault();
        return ui.modal === "palette" ? ui.closeModal() : ui.openModal("palette");
      }
      if (mod && k === "s") {
        e.preventDefault();
        if (pref(useSession.getState().prefs, "autoCommit", false)) return void push();
        return ui.openModal("commit");
      }
      // Text boxes have their own undo.
      if (mod && (k === "z" || k === "y") && !isTyping(e.target) && !ui.modal && !usePresent.getState().active) {
        e.preventDefault();
        const h = useHistory.getState();
        return k === "y" || e.shiftKey ? h.redo() : h.undo();
      }
      // `code`: with Alt, a Mac types another letter.
      if (mod && e.altKey && e.code === "KeyM" && useComments.getState().author !== null && !ui.modal && !usePresent.getState().active && deck.slides[current]) {
        e.preventDefault();
        return startComment({ slide: deck.slides[current].startLine });
      }
      if (mod && e.key === "Enter") {
        e.preventDefault();
        if (deck.slides.length) usePresent.getState().start(current);
        return;
      }
      if (e.key === "?" && !ui.modal && !isTyping(e.target) && !usePresent.getState().active) return ui.openModal("shortcuts");
      if (e.key === "Escape" && !ui.modal) useEditor.getState().set({ pick: null, insertOpen: false, syntaxOpen: false, transitionPick: null });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [deck, current, push]);
}
