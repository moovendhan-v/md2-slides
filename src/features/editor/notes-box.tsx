"use client";

import { useState } from "react";
import { readNotes, writeNotes } from "@/domain/source/slide-text";
import { cn } from "@/lib/utils";
import { useActiveSource, useWorkspace } from "@/stores/workspace";

/** Speaker notes of the slide written at `line`. */
export function NotesBox({ line, className }: { line: number; className?: string }) {
  const src = useActiveSource();
  const [typed, setTyped] = useState<{ line: number; text: string } | null>(null);
  const saved = readNotes(src, line);
  return (
    <textarea
      aria-label="Speaker notes"
      placeholder="What you want to say on this slide. Only you see it while presenting."
      // Spaces at the end are not written, but belong to what is being typed.
      value={typed?.line === line ? typed.text : saved}
      onFocus={() => setTyped({ line, text: saved })}
      onBlur={() => setTyped(null)}
      onChange={(e) => {
        setTyped({ line, text: e.target.value });
        useWorkspace.getState().updateSource((s) => writeNotes(s, line, e.target.value));
      }}
      className={cn("w-full resize-none bg-transparent text-[13px] leading-6 text-foreground/90 outline-none [field-sizing:content] placeholder:text-muted-foreground/60", className)}
    />
  );
}
