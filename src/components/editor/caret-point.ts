/** Screen position under the caret at `col` of a mirror row, whichever wrapped line it is on. */
export function caretPoint(row: HTMLElement, col: number, lineHeight: number) {
  const box = row.getBoundingClientRect();
  const walk = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(), left = col; n; n = walk.nextNode()) {
    const len = n.textContent?.length ?? 0;
    if (left > len) {
      left -= len;
      continue;
    }
    const at = document.createRange();
    at.setStart(n, left);
    at.collapse(true);
    const rects = at.getClientRects();
    const c = rects[rects.length - 1];
    if (c) return { x: c.left, y: Math.floor((c.top - box.top) / lineHeight) * lineHeight + box.top + lineHeight };
    break;
  }
  return { x: box.left, y: box.top + lineHeight };
}
