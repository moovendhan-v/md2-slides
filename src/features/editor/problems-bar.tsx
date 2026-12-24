"use client";

import { useDeck } from "@/app-shell/deck-context";
import { Icon } from "@/components/common/icon";
import { useEditor } from "@/stores/editor";

const SEV = {
  error: ["x-circle", "text-red-400"],
  warn: ["warning", "text-amber-400"],
  info: ["info", "text-blue-400"],
} as const;

/** How many errors and warnings the deck has; opens the list. */
export function ProblemsButton({ className }: { className?: string }) {
  const { deck } = useDeck();
  const { problemsOpen, set } = useEditor();
  const errs = deck.problems.filter((p) => p.sev === "error").length;
  const warns = deck.problems.length - errs;
  return (
    <button type="button" aria-expanded={problemsOpen} aria-label={`Problems: ${errs} errors, ${warns} warnings`} title="Problems in the Markdown" onClick={() => set({ problemsOpen: !problemsOpen })} className={className}>
      <span className={errs ? "text-red-400" : undefined}>
        <Icon name="x-circle" /> {errs}
      </span>
      <span className={warns ? "text-amber-400" : undefined}>
        <Icon name="warning" /> {warns}
      </span>
    </button>
  );
}

/** The list of problems, when open. */
export function ProblemsList() {
  const { deck } = useDeck();
  const { problemsOpen, jumpTo } = useEditor();
  if (!problemsOpen) return null;
  return (
    <div className="max-h-40 shrink-0 overflow-auto border-t border-border bg-background py-1">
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
  );
}
