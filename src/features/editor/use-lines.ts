"use client";

import { useState } from "react";
import { useHistory } from "@/stores/history";
import { useEditor } from "@/stores/editor";
import { useWorkspace } from "@/stores/workspace";

export interface Lines {
  start: number;
  count: number;
}

const source = () => {
  const s = useWorkspace.getState();
  return s.files[s.activeKey] ?? "";
};

/**
 * A text box on some lines of the deck. While it has the focus it stays on the lines it began with, however the
 * deck around it is read: a blank line may make two blocks of one, but not of the box being typed in.
 */
export function useHeld<K>() {
  const [held, setHeld] = useState<(Lines & { key: K; text: string }) | null>(null);
  const src = useWorkspace((s) => s.files[s.activeKey] ?? "");
  // Changed from elsewhere (undo, a newer version): the lines are no longer the ones held.
  const ok = held && src.split("\n").slice(held.start, held.start + held.count).join("\n") === held.text ? held : null;
  return {
    held: ok,
    hold: (key: K, at: Lines) => {
      useHistory.getState().setGroup(null);
      setHeld({ key, ...at, text: source().split("\n").slice(at.start, at.start + at.count).join("\n") });
    },
    release: () => setHeld(null),
    write: (key: K, at: Lines, text: string) => {
      const now = ok?.key === key ? ok : at;
      const L = source().split("\n");
      const next = text.split("\n");
      L.splice(now.start, now.count, ...next);
      setHeld({ key, start: now.start, count: next.length, text });
      useWorkspace.getState().setSource(L.join("\n"));
    },
    /** Tell the rest of the editor where the caret is. */
    caret: (at: Lines, line: number) => useEditor.getState().curLine !== at.start + line && useEditor.getState().set({ curLine: at.start + line }),
  };
}
