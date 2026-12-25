/** Spacing of a slide as it is written: `pad: 4 6`, `gap: 2`, `cols: 60 40`. Sizes are in percent of the slide's width. */

export type Sides = [top: number, right: number, bottom: number, left: number];

const numbers = (v: string | undefined) => (v ?? "").split(/\s+/).filter(Boolean).map(Number).filter((n) => !Number.isNaN(n));

/** One to four sizes, as in CSS. */
export function readPad(v: string | undefined, or: Sides): Sides {
  const [t, r = t, b = t, l = r] = numbers(v);
  return t === undefined ? or : [t, r, b, l];
}

const tidy = (n: number) => String(Math.round(n * 10) / 10);

/** As short as it can be written. */
export function writePad(p: Sides): string {
  const [t, r, b, l] = p.map(tidy);
  return r !== l ? `${t} ${r} ${b} ${l}` : t !== b ? `${t} ${r} ${b}` : t !== r ? `${t} ${r}` : t;
}

/** Round to a fifth of a percent, between `min` and `max`, and onto `snap` when it is close. */
export function settle(v: number, min: number, max: number, snap?: number): number {
  const x = snap !== undefined && Math.abs(v - snap) < 0.4 ? snap : Math.round(v * 5) / 5;
  return Math.round(Math.max(min, Math.min(max, x)) * 10) / 10;
}

/** Widths of the columns after the border right of column `i` was pulled by `by` percent. */
export function pullColumn(widths: number[], i: number, by: number): string {
  const total = widths.reduce((a, w) => a + w, 0);
  const share = widths.map((w) => (w / total) * 100);
  const pair = share[i] + share[i + 1];
  // In steps of five, and at the middle.
  const left = Math.max(10, Math.min(pair - 10, Math.abs(share[i] + by - pair / 2) < 2 ? pair / 2 : Math.round((share[i] + by) / 5) * 5));
  share[i] = left;
  share[i + 1] = pair - left;
  return share.map((s) => String(Math.round(s))).join(" ");
}
