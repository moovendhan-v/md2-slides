"use client";

import { useEffect, useRef, useState, startTransition } from "react";
import type { TemplateRecord } from "@/engine/types";
import { AuthorCredit } from "@/components/common/author-credit";
import { Icon } from "@/components/common/icon";
import { SlideView } from "@/components/slide/slide-view";
import { useTemplateDeck } from "./use-template-look";

/** As large as a card, until its template is loaded. */
export function TemplateSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3">
      <div className="aspect-video w-full animate-pulse rounded-lg bg-gradient-to-br from-muted to-accent motion-reduce:animate-none" />
      <div className="flex h-[38px] flex-col justify-center gap-2 px-1">
        <div className="h-3 w-2/5 rounded bg-muted" />
        <div className="h-2.5 w-3/5 rounded bg-muted" />
      </div>
    </div>
  );
}

/** How far outside the view a card is already drawn. */
const AHEAD = 900;

/** One place in the list. Its slide is drawn shortly before it scrolls into view, and let go again after. */
export function TemplateSlot({ template, pageStart, onOpen, onAuthorClick }: { template?: TemplateRecord; pageStart?: number; onOpen: (t: TemplateRecord) => void; onAuthorClick: (github?: string) => void }) {
  const slot = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = slot.current!;
    const watch = new IntersectionObserver(([e]) => startTransition(() => setNear(e.isIntersecting)), { root: el.closest("[data-scroller]"), rootMargin: `${AHEAD}px 0px` });
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return (
    <div ref={slot} data-page-start={pageStart} className="ui-enter min-w-0">
      {near && template ? <TemplateCard template={template} onOpen={() => onOpen(template)} onAuthorClick={onAuthorClick} /> : <TemplateSkeleton />}
    </div>
  );
}

export function TemplateCard({
  template: t,
  onOpen,
  onAuthorClick,
}: {
  template: TemplateRecord;
  onOpen: () => void;
  onAuthorClick?: (github?: string) => void;
}) {
  const parsed = useTemplateDeck(t);
  const first = parsed?.deck.slides[0];
  return (
    <div role="button" tabIndex={0} onClick={onOpen} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onOpen())} className="ui-fade group flex cursor-pointer flex-col gap-3 rounded-xl border border-border bg-card p-3 text-left transition-colors hover:border-blue-500">
      <div className="overflow-hidden rounded-lg ring-1 ring-border">{first && parsed && <SlideView slide={first} index={0} total={1} look={parsed.look} />}</div>
      <div className="flex items-start justify-between gap-2 px-1">
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-[13px] font-medium text-zinc-50">{t.name}</span>
          <span className="flex min-w-0 items-center gap-1 text-xs text-zinc-500">
            <span className="shrink-0">
              {t.cat} · {parsed?.deck.slides.length ?? 0} {parsed?.deck.slides.length === 1 ? "slide" : "slides"} ·
            </span>
            <AuthorCredit
              name={t.author}
              github={t.authorGithub}
              size={14}
              stopPropagation
              onClick={onAuthorClick ? () => onAuthorClick(t.authorGithub) : undefined}
            />
          </span>
        </div>
        {t.community && (
          <span className="flex shrink-0 items-center gap-1 text-xs text-zinc-400">
            <Icon name="star" /> {t.stars ?? 0}
          </span>
        )}
      </div>
    </div>
  );
}
