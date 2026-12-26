"use client";

import { useEffect, useLayoutEffect, useState, type RefObject } from "react";

/**
 * One long scrolling list that is still counted in pages of `per`. Every item is in the list from the
 * start, so the scrollbar is right; only the pages around the one in view (`near`) need loading.
 * The first item of each page carries `data-page-start={page}`. Another `list` starts at the top: where
 * `data-list-top` is, if there is one, so that a bar that sticks above the list (`data-list-bar`) stays put.
 */
export function useScrollPages(scroller: RefObject<HTMLElement | null>, { list, total, per }: { list: string; total: number; per: number }) {
  const [at, setAt] = useState({ list, page: 0 });
  const last = Math.max(0, Math.ceil(total / per) - 1);
  const page = at.list === list ? Math.min(at.page, last) : 0;

  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const mark = el.querySelector("[data-list-top]");
    el.scrollTo({ top: mark ? Math.min(el.scrollTop, el.scrollTop + mark.getBoundingClientRect().top - el.getBoundingClientRect().top) : 0 });
  }, [list, scroller]);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const measure = () => {
      const starts = [...el.querySelectorAll<HTMLElement>("[data-page-start]")];
      if (!starts.length) return;
      const box = el.getBoundingClientRect();
      const atEnd = el.scrollTop > 0 && el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
      // The page that holds the middle of the view; at the very end, the last one.
      const middle = box.top + box.height / 2;
      const seen = atEnd ? starts[starts.length - 1] : (starts.findLast((s) => s.getBoundingClientRect().top <= middle) ?? starts[0]);
      const next = Number(seen.dataset.pageStart);
      setAt((s) => (s.list === list && s.page === next ? s : { list, page: next }));
    };
    el.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      el.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, [list, total, scroller]);

  const goTo = (n: number) => {
    setAt({ list, page: n });
    const el = scroller.current;
    const start = el?.querySelector(`[data-page-start="${n}"]`);
    if (!el || !start) return;
    const bar = el.querySelector("[data-list-bar]")?.getBoundingClientRect().height ?? 0;
    // Page 1 goes back to the very top, with the heading and the search.
    const top = n ? el.scrollTop + start.getBoundingClientRect().top - el.getBoundingClientRect().top - bar - 20 : 0;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return el.scrollTo({ top });
    // Far away it starts nearer, or everything on the way would fly past.
    const far = 1.5 * el.clientHeight;
    if (Math.abs(top - el.scrollTop) > 3 * el.clientHeight) el.scrollTo({ top: top + Math.sign(el.scrollTop - top) * far });
    el.scrollTo({ top, behavior: "smooth" });
  };
  return { page, goTo, near: (index: number) => Math.abs(Math.floor(index / per) - page) <= 1 };
}
