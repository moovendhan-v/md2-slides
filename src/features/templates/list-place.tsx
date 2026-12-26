"use client";

import { Icon } from "@/components/common/icon";

const button = "grid size-8 place-items-center rounded-full text-muted-foreground transition-colors enabled:hover:bg-accent enabled:hover:text-foreground disabled:opacity-35";

/** Where in the long list one is, small and always in reach, with steps up and down. `page` starts at 0. */
export function ListPlace({ page, per, total, onPage }: { page: number; per: number; total: number; onPage: (page: number) => void }) {
  const last = Math.ceil(total / per) - 1;
  return (
    <nav aria-label="Pages" className="sticky bottom-4 z-10 mx-auto flex items-center gap-1 rounded-full border border-border bg-background/90 py-1 pr-1 pl-4 text-xs text-muted-foreground shadow-lg backdrop-blur">
      <span className="pr-1 tabular-nums">
        {page * per + 1}–{Math.min(total, (page + 1) * per)} of {total}
      </span>
      <button type="button" className={button} aria-label="Previous page" title="Up" disabled={page === 0} onClick={() => onPage(page - 1)}><Icon name="caret-up" /></button>
      <button type="button" className={button} aria-label="Next page" title="Down" disabled={page >= last} onClick={() => onPage(page + 1)}><Icon name="caret-down" /></button>
      <button type="button" className={button} aria-label="Back to the top" title="Back to the top" disabled={page === 0} onClick={() => onPage(0)}><Icon name="arrow-line-up" /></button>
    </nav>
  );
}
