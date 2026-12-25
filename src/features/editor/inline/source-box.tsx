"use client";

import { useEffect, useRef, useState } from "react";
import type { Block } from "@/engine/types";
import { blockRange } from "@/domain/source/blocks";
import { useHistory } from "@/stores/history";
import { useWorkspace } from "@/stores/workspace";

/** The Markdown of one block, changed beside it. For blocks whose content is not text on the slide: charts, code, formulas. */
export function SourceBox({ block, onDone }: { block: Block; onDone: () => void }) {
  const [first] = useState(() => blockRange(useWorkspace.getState().files[useWorkspace.getState().activeKey] ?? "", block));
  const [text, setText] = useState(first.text);
  const lines = useRef(first.text.split("\n").length);
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    useHistory.getState().setGroup(`box ${block.line} ${Date.now()}`);
    box.current?.focus();
    return () => useHistory.getState().setGroup(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one step to undo per time it is open
  }, []);
  const write = (value: string) => {
    setText(value);
    // Its own lines, however the text is read in the meantime.
    const next = value.replace(/^---$/gm, "—").split("\n");
    useWorkspace.getState().updateSource((src) => {
      const L = src.split("\n");
      L.splice(first.start, lines.current, ...next);
      return L.join("\n");
    });
    lines.current = next.length;
  };
  return (
    <textarea
      ref={box}
      value={text}
      aria-label="Markdown of this block"
      spellCheck={false}
      wrap="off"
      rows={Math.min(14, Math.max(4, text.split("\n").length))}
      onChange={(e) => write(e.target.value)}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape" || (e.key === "Enter" && (e.metaKey || e.ctrlKey))) {
          e.preventDefault();
          onDone();
        }
      }}
      className="w-full resize-y rounded-md border border-border bg-background p-2.5 font-mono text-xs leading-5 text-foreground outline-none focus:border-blue-500"
    />
  );
}
