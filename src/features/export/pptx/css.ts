/** CSS value parsing for the editable PowerPoint export (pure, no DOM). */

export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

/** Parse a computed CSS colour: `rgb()`, `rgba()` or `color(srgb …)`. Null when transparent or unknown. */
export function parseColor(css: string): Rgba | null {
  const m = css.match(/^rgba?\(([^)]+)\)$/);
  const srgb = css.match(/^color\(srgb ([^)]+)\)$/);
  const parts = (m ?? srgb)?.[1].split(/[\s,/]+/).filter(Boolean).map((x) => (x.endsWith("%") ? parseFloat(x) / 100 : parseFloat(x)));
  if (!parts || parts.length < 3 || parts.some(Number.isNaN)) return null;
  const k = srgb ? 255 : 1;
  const a = parts[3] ?? 1;
  return a <= 0 ? null : { r: parts[0] * k, g: parts[1] * k, b: parts[2] * k, a: Math.min(1, a) };
}

/** `RRGGBB`, the form PowerPoint files use. */
export const hex = (c: Rgba) => [c.r, c.g, c.b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("").toUpperCase();

/** A translucent colour as it looks on top of an opaque one. */
export const over = (c: Rgba, base: Rgba): Rgba => ({
  r: c.r * c.a + base.r * (1 - c.a),
  g: c.g * c.a + base.g * (1 - c.a),
  b: c.b * c.a + base.b * (1 - c.a),
  a: 1,
});

export interface Edge {
  color: Rgba;
  inset: boolean;
  x: number;
  y: number;
  spread: number;
}

/** The unblurred shadows of a computed `box-shadow`: the outlines, rings and rules slides are drawn with. */
export function hardShadows(css: string): Edge[] {
  if (!css || css === "none") return [];
  const out: Edge[] = [];
  // Split on commas outside parentheses.
  for (const part of css.split(/,(?![^(]*\))/)) {
    const color = parseColor(part.match(/(?:rgba?|color)\([^)]*\)/)?.[0] ?? "");
    const px = [...part.replace(/(?:rgba?|color)\([^)]*\)/, "").matchAll(/(-?[\d.]+)px/g)].map((m) => +m[1]);
    if (!color || px.length < 4 || px[2] > 0 || (!px[0] && !px[1] && px[3] <= 0)) continue;
    out.push({ color, inset: /\binset\b/.test(part), x: px[0], y: px[1], spread: px[3] });
  }
  return out;
}

/**
 * The font to name in the file: the stack's first family (`"Space Grotesk", sans-serif` → `Space Grotesk`).
 * Code fonts become Courier New, which every computer has and which is just as wide, because a
 * missing code font would be replaced by a proportional one and code would lose its columns.
 */
export function fontName(stack: string): string {
  if (/monospace/.test(stack)) return "Courier New";
  const first = stack.split(",")[0].trim().replace(/^["']|["']$/g, "");
  return { "sans-serif": "Arial", "system-ui": "Arial", "ui-sans-serif": "Arial", serif: "Georgia" }[first] ?? first;
}

/** Apply `text-transform`, which PowerPoint text does not have. */
export function transformText(text: string, transform: string): string {
  if (transform === "uppercase") return text.toUpperCase();
  if (transform === "lowercase") return text.toLowerCase();
  if (transform === "capitalize") return text.replace(/(^|\s)\S/g, (c) => c.toUpperCase());
  return text;
}
