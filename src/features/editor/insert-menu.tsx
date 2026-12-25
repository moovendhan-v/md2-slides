"use client";

import { useMemo, useState } from "react";
import { BLOCK_SNIPPETS } from "@/data";
import { fillData } from "@/domain/deck/csv";
import { thumbLook } from "@/domain/deck/look";
import { searchSnippets } from "@/domain/deck/snippet-search";
import { useDeck } from "@/app-shell/deck-context";
import { Icon } from "@/components/common/icon";
import { SlideView } from "@/components/slide/slide-view";
import { Button } from "@/components/ui/button";
import { useEngine } from "@/engine/provider";
import { useBlockActions } from "@/hooks/use-block-actions";
import { useDeckActions } from "@/hooks/use-deck-actions";
import { cn } from "@/lib/utils";
import { useEditor } from "@/stores/editor";
import { useRepoHost } from "@/stores/repo-host";
import { useUi } from "@/stores/ui";

/** "/" block inserter: searchable, grouped snippet list with a live rendered preview. */
export function InsertMenu() {
  const engine = useEngine();
  const { look, repo } = useDeck();
  const fromRepo = useRepoHost((s) => !!s.host) && !!repo;
  const { insertOpen, insertAt, snipHover, set } = useEditor();
  const width = useUi((s) => s.width);
  const actions = useDeckActions();
  const blocks = useBlockActions();
  const [query, setQuery] = useState("");
  const matches = useMemo(() => searchSnippets(BLOCK_SNIPPETS, query), [query]);
  const groups = useMemo(() => {
    // Grouped by category while browsing; one ranked list while searching.
    const g: { cat: string; items: { i: number; label: string; icon: string }[] }[] = [];
    for (const i of matches) {
      const s = BLOCK_SNIPPETS[i];
      const cat = query ? "Results" : s.cat;
      let G = g.find((x) => x.cat === cat);
      if (!G) g.push((G = { cat, items: [] }));
      G.items.push({ i, label: s.label, icon: s.icon || "cube" });
    }
    return g;
  }, [matches, query]);
  const order = groups.flatMap((g) => g.items.map((it) => it.i));
  const snip = BLOCK_SNIPPETS[snipHover] ?? BLOCK_SNIPPETS[0];
  const preview = useMemo(() => fillData(engine.parse(`# ${snip.label}\n${snip.md}`), "", () => "Quarter,Revenue,Costs\nQ1,12,8\nQ2,18,9\nQ3,24,11\nQ4,31,13").slides[0], [engine, snip]);
  if (!insertOpen) return null;
  const close = () => {
    setQuery("");
    set({ insertOpen: false, insertInto: null });
  };
  const insert = (i: number) => {
    setQuery("");
    const { insertInto } = useEditor.getState();
    if (!insertInto) return actions.insertAtCursor(BLOCK_SNIPPETS[i].md);
    set({ insertOpen: false, insertInto: null });
    blocks.insert(insertInto.line, BLOCK_SNIPPETS[i].md, insertInto.after);
  };
  /** The dialog puts it where the block would have gone. */
  const pickDiagram = () => {
    setQuery("");
    set({ insertOpen: false });
    useUi.getState().openModal("diagram");
  };
  const onSearchKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const at = order.indexOf(snipHover);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!order.length) return;
      const next = at < 0 ? 0 : (at + (e.key === "ArrowDown" ? 1 : order.length - 1)) % order.length;
      set({ snipHover: order[next] });
      document.getElementById(`snip-${order[next]}`)?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter") {
      e.preventDefault();
      const pick = at >= 0 ? snipHover : order[0];
      if (pick != null) insert(pick);
    } else if (e.key === "Escape") close();
  };
  const w = Math.min(640, width - 24);
  return (
    <>
      <div className="fixed inset-0 z-40" onClick={close} />
      <div
        className="fixed z-50 flex h-[380px] overflow-hidden rounded-xl border border-border bg-background shadow-2xl"
        style={{ left: Math.max(12, Math.min(insertAt.x, width - w - 12)), top: Math.min(insertAt.y, window.innerHeight - 392), width: w }}
      >
        <div className="flex w-56 shrink-0 flex-col border-r border-border">
          <div className="flex items-center gap-2 border-b border-border px-3">
            <Icon name="magnifying-glass" className="text-muted-foreground" />
            <input
              autoFocus
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                const first = searchSnippets(BLOCK_SNIPPETS, e.target.value)[0];
                if (first != null) set({ snipHover: first });
              }}
              onKeyDown={onSearchKey}
              placeholder="Search blocks, diagrams…"
              aria-label="Search blocks"
              className="h-9 min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-muted-foreground/70"
            />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto py-1.5">
          {!order.length && <p className="px-3 py-4 text-xs text-muted-foreground">No blocks match “{query}”</p>}
          {groups.map((g) => (
            <div key={g.cat}>
              <div className="px-3 pt-2 pb-1 text-[10px] tracking-wider text-muted-foreground uppercase">{g.cat}</div>
              {g.items.map((it) => (
                <button
                  key={it.i}
                  id={`snip-${it.i}`}
                  type="button"
                  onMouseEnter={() => set({ snipHover: it.i })}
                  onClick={() => insert(it.i)}
                  className={cn("flex h-7 w-full items-center gap-2 px-3 text-left text-[13px] text-foreground/85", it.i === snipHover && "bg-muted/70 text-foreground")}
                >
                  <Icon name={it.icon} className="text-muted-foreground" />
                  {it.label}
                </button>
              ))}
            </div>
          ))}
          </div>
          {fromRepo && (
            <button type="button" onClick={pickDiagram} className="flex h-9 shrink-0 items-center gap-2 border-t border-border px-3 text-left text-[13px] text-foreground/85 hover:bg-muted/70 hover:text-foreground">
              <Icon name="tree-structure" className="text-violet-400" /> Diagram from md2arch…
            </button>
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-3 p-3">
          {preview && <SlideView slide={preview} index={0} total={1} look={thumbLook(look)} />}
          <pre className="min-h-0 flex-1 overflow-auto rounded-md bg-muted/70 p-2 font-mono text-[11px] leading-4 text-muted-foreground">{snip.md}</pre>
          <Button size="sm" className="self-end bg-primary text-primary-foreground hover:bg-primary/90" onClick={() => insert(snipHover)}>
            Insert {snip.label} <span className="ml-1 text-muted-foreground">↵</span>
          </Button>
        </div>
      </div>
    </>
  );
}
