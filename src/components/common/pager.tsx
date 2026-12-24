"use client";

import { Icon } from "@/components/common/icon";
import { Button } from "@/components/ui/button";
import { pageNumbers } from "@/lib/paging";

/** “1–12 of 153” and page buttons. Stays one line however many pages there are. `page` starts at 0. */
export function Pager({ page, per, total, noun, onPage }: { page: number; per: number; total: number; noun: string; onPage: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / per));
  if (pages < 2) return null;
  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
      <span>
        {page * per + 1}–{Math.min(total, (page + 1) * per)} of {total} {noun}
      </span>
      <div className="flex items-center gap-1">
        <Button variant="outline" size="sm" className="h-8 border-input" aria-label="Previous page" disabled={page === 0} onClick={() => onPage(page - 1)}>
          <Icon name="caret-left" /> <span className="hidden sm:inline">Prev</span>
        </Button>
        {pageNumbers(page, pages).map((n, i) =>
          n == null ? (
            <span key={`gap-${i}`} className="w-5 text-center">…</span>
          ) : (
            <Button key={n} size="sm" variant={n === page ? "default" : "ghost"} aria-label={`Page ${n + 1}`} aria-current={n === page ? "page" : undefined} className="h-8 min-w-8 px-2" onClick={() => onPage(n)}>
              {n + 1}
            </Button>
          ),
        )}
        <Button variant="outline" size="sm" className="h-8 border-input" aria-label="Next page" disabled={page >= pages - 1} onClick={() => onPage(page + 1)}>
          <span className="hidden sm:inline">Next</span> <Icon name="caret-right" />
        </Button>
      </div>
    </nav>
  );
}
