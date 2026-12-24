/** Letters of `query` found in `text` in order, best first letters preferred. Null when they aren't all there. */
export function fuzzy(query: string, text: string): { score: number; hits: number[] } | null {
  const q = query.toLowerCase().replace(/\s+/g, "");
  if (!q) return { score: 0, hits: [] };
  const t = text.toLowerCase();
  const starts = (i: number) => i === 0 || /[^a-z0-9]/.test(t[i - 1]) || (/[a-z]/.test(text[i - 1]) && /[A-Z]/.test(text[i]));
  let best: { score: number; hits: number[] } | null = null;
  // Each place the first letter is found; from there, letters in a row or at the start of a word win.
  for (let first = t.indexOf(q[0]); first >= 0; first = t.indexOf(q[0], first + 1)) {
    const hits = [first];
    let score = first === 0 ? 12 : starts(first) ? 8 : 0;
    for (let k = 1; k < q.length; k++) {
      const last = hits[k - 1];
      let at = t[last + 1] === q[k] ? last + 1 : -1;
      if (at >= 0) score += 5;
      else {
        for (let i = last + 1; i < t.length && at < 0; i++) if (t[i] === q[k] && starts(i)) at = i;
        if (at >= 0) score += 4;
        else {
          at = t.indexOf(q[k], last + 1);
          if (at < 0) break;
          score -= Math.min(3, at - last - 1);
        }
      }
      hits.push(at);
    }
    if (hits.length === q.length && (!best || score > best.score)) best = { score, hits };
  }
  // Of two equal matches, the shorter word is the closer one.
  return best && { score: best.score - text.length / 50, hits: best.hits };
}
