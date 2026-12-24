/**
 * The page buttons to show: first, last and the ones around the current page, at most seven places.
 * `null` is a gap. Pages start at 0.
 */
export function pageNumbers(page: number, pages: number): (number | null)[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i);
  const from = Math.max(1, Math.min(page - 1, pages - 5));
  const to = Math.min(pages - 2, Math.max(page + 1, 4));
  const middle = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  return [0, ...(from > 1 ? [null] : []), ...middle, ...(to < pages - 2 ? [null] : []), pages - 1];
}
