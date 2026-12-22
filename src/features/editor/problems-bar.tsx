"use client";

import { useDeck } from "@/app-shell/deck-context";
import { Icon } from "@/components/common/icon";
import { useEditor } from "@/stores/editor";

const SEV = {
  error: ["x-circle", "text-red-400"],
  warn: ["warning", "text-amber-400"],
  info: ["info", "text-blue-400"],
} as const;

/** Collapsible problems list + caret position, like an IDE status bar. */
export function ProblemsBar() {
  const { deck, current } = useDeck();
  const { problemsOpen, curLine, set, jumpTo } = useEditor();
  const errs = deck.problems.filter((p) => p.sev === "error").length;
  const warns = deck.problems.length - errs;
  return (
    <div className="shrink-0 border-t border-border bg-background">
      {problemsOpen && (
        <div className="max-h-40 overflow-auto py-1">
          {deck.problems.length === 0 ? (
            <p className="px-4 py-2 text-xs text-muted-foreground">No problems — the deck parses cleanly.</p>
          ) : (
            deck.problems.map((p, i) => (
              <button key={i} type="button" onClick={() => jumpTo(p.line)} className="flex w-full items-center gap-2 px-4 py-1 text-left text-xs hover:bg-accent">
                <Icon name={SEV[p.sev][0]} className={SEV[p.sev][1]} />
                <span className="flex-1 text-foreground/85">{p.msg}</span>
                <span className="font-mono text-muted-foreground">Ln {p.line + 1}</span>
              </button>
            ))
          )}
        </div>
      )}
      <button type="button" onClick={() => set({ problemsOpen: !problemsOpen })} className="flex h-8 w-full items-center gap-3 px-3 text-xs text-muted-foreground hover:bg-muted/50">
        <Icon name={problemsOpen ? "caret-down" : "caret-up"} />
        <span className={errs ? "text-red-400" : "text-muted-foreground"}>
          <Icon name="x-circle" /> {errs}
        </span>
        <span className={warns ? "text-amber-400" : "text-muted-foreground"}>
          <Icon name="warning" /> {warns}
        </span>
        <span>Problems</span>
        <span className="ml-auto font-mono text-muted-foreground">
          Ln {curLine + 1} · slide {current + 1}
        </span>
      </button>
    </div>
  );
}
