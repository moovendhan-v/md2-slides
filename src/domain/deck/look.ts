import { FONTS, PALETTES } from "./constants";
import { styleParts, styleRadius, type StyleParts } from "./styles";
import { cleanFont } from "./web-fonts";

/** Deck-level options read from front-matter (with defaults). */
export interface DeckOptions {
  palette: string;
  mode: "dark" | "light";
  accent: string;
  /** Own background and text colours instead of the palette's ("" = palette). */
  bgColor: string;
  textColor: string;
  bg: string;
  /** One of STYLES, or "" for the plain look. */
  style: string;
  glass: boolean;
  font: string;
  /** Google Fonts instead of the font pair's ("" = the pair's). */
  headingFont: string;
  bodyFont: string;
  radius: number;
  density: "compact" | "normal" | "roomy";
  aspectKey: "16:9" | "4:3" | "1:1";
  footer: string;
  nums: boolean;
  bar: boolean;
  logo: string;
  clicks: boolean;
  titleScale: number;
  bodyScale: number;
  fontScale: number;
  codeScale: number;
  animate: string;
  transition: string;
  stagger: number;
}

const ASPECTS = { "16:9": "16 / 9", "4:3": "4 / 3", "1:1": "1 / 1" } as const;

const HEX = /^#[0-9a-f]{6}$/i;
const hexOr = (v: string | undefined) => (v && /^#[0-9a-f]{6}$/i.test(v) ? v : "");

export function deckOptions(m: Record<string, string>): DeckOptions {
  const aspectKey = (m.aspect in ASPECTS ? m.aspect : "16:9") as DeckOptions["aspectKey"];
  return {
    palette: m.theme || "zinc",
    mode: m.mode === "light" ? "light" : "dark",
    accent: m.accent || "#60a5fa",
    bgColor: hexOr(m.bgColor),
    textColor: hexOr(m.textColor),
    bg: m.bg || "solid",
    style: m.style || "",
    glass: m.glass === "true",
    font: m.font || "geist",
    headingFont: cleanFont(m.headingFont),
    bodyFont: cleanFont(m.bodyFont),
    radius: m.radius != null ? +m.radius : styleRadius(m.style),
    density: (["compact", "roomy"].includes(m.density) ? m.density : "normal") as DeckOptions["density"],
    aspectKey,
    footer: m.footer || "",
    nums: m.nums !== "false",
    bar: m.bar === "true",
    logo: m.logo || "",
    clicks: m.clicks === "true",
    titleScale: +m.titleScale || 1,
    bodyScale: +m.bodyScale || 1,
    fontScale: +m.fontScale || +m.fontSize || 1,
    codeScale: +m.codeScale || 1,
    animate: m.animate || "fade-up",
    transition: m.transition || "fade",
    stagger: +m.stagger || 90,
  };
}

export interface CardSurface {
  bg: string;
  ring: string;
  blur: string;
}

/** Fully resolved design tokens for rendering one deck. */
export interface Look {
  mode: "dark" | "light";
  glass: boolean;
  aspect: string;
  fg: string;
  muted: string;
  panel: string;
  rule: string;
  accent: string;
  bgCss: string;
  bgSolid: string;
  font: string;
  headFont: string;
  /** Google Fonts to load for this deck. */
  webFonts: string[];
  mono: string;
  headW: number;
  headLs: string;
  radius: string;
  r: string;
  pad: string;
  gap: string;
  sp: number;
  chip: string;
  codeBg: string;
  bodySize: string;
  bulletSize: string;
  titleScale: number;
  anim: string;
  stagger: number;
  codeSize: string;
  tableSize: string;
  bar: boolean;
  logo: string;
  clicks: boolean;
  nums: boolean;
  footer: string;
  card: CardSurface;
  ink: string;
  /** The deck style's own label, title and placement; null without one. */
  style: StyleParts | null;
}

export const hexA = (h: string, a: number) => {
  const n = parseInt(h.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

/** `a` with `t` (0–1) of `b` mixed in. */
export const mixHex = (a: string, b: string, t: number) => {
  const [x, y] = [rgb(a), rgb(b)];
  return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("");
};

/** Perceived brightness, 0 (black) to 1 (white). */
export const brightness = (h: string) => {
  const [r, g, b] = rgb(h);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
};

/** Palette colours with the deck's own background and text colours worked in. */
function colours(o: DeckOptions): { dark: boolean; tones: [string, string, string, string] } {
  const P = PALETTES[o.palette] || PALETTES.zinc;
  // An own background decides whether the deck is dark, so rules, cards and text stay readable on it.
  const dark = o.bgColor ? brightness(o.bgColor) < 0.5 : o.mode !== "light";
  const [bg0, fg0, muted0, panel0] = dark ? P.dark : P.light;
  const bg = o.bgColor || bg0;
  const fg = o.textColor || fg0;
  if (!o.bgColor && !o.textColor) return { dark, tones: [bg0, fg0, muted0, panel0] };
  return { dark, tones: [bg, fg, mixHex(fg, bg, 0.35), o.bgColor ? mixHex(bg, fg, 0.06) : panel0] };
}

function background(id: string, bg: string, acc: string, dark: boolean, rule: string, ink: string) {
  const g = (a: number) => hexA(acc, a);
  const map: Record<string, string> = {
    solid: bg,
    gradient: `linear-gradient(135deg, ${g(dark ? 0.22 : 0.14)} 0%, ${bg} 55%)`,
    mesh: `radial-gradient(60% 70% at 85% 10%, ${g(dark ? 0.35 : 0.22)}, transparent 70%), radial-gradient(50% 60% at 5% 100%, ${hexA(dark ? "#a855f7" : "#f472b6", dark ? 0.22 : 0.15)}, transparent 70%), ${bg}`,
    grid: `linear-gradient(${rule} 1px, transparent 1px) 0 0/4cqw 4cqw, linear-gradient(90deg, ${rule} 1px, transparent 1px) 0 0/4cqw 4cqw, ${bg}`,
    dots: `radial-gradient(${ink}.14) .12cqw, transparent .14cqw) 0 0/2.4cqw 2.4cqw, ${bg}`,
    spotlight: `radial-gradient(70% 80% at 50% -10%, ${g(dark ? 0.3 : 0.18)}, transparent 70%), ${bg}`,
  };
  return map[id] || bg;
}

export function buildLook(o: DeckOptions): Look {
  const { dark, tones: [bg, fg, muted, panel] } = colours(o);
  const F = FONTS[o.font] || FONTS.geist;
  const acc = o.accent || "#60a5fa";
  const d = { compact: 0.8, normal: 1, roomy: 1.2 }[o.density] || 1;
  const rule = dark ? "rgba(255,255,255,.1)" : "rgba(0,0,0,.1)";
  const ink = dark ? "rgba(255,255,255," : "rgba(0,0,0,";
  const glassCard: CardSurface = {
    bg: dark ? "rgba(255,255,255,.06)" : "rgba(255,255,255,.55)",
    ring: `inset 0 0 0 1px ${dark ? "rgba(255,255,255,.14)" : "rgba(255,255,255,.8)"}, 0 1cqw 3cqw ${ink}.12)`,
    blur: "blur(1.4cqw) saturate(1.4)",
  };
  const style = styleParts(o.style, { bg, fg, accent: HEX.test(acc) ? acc : "#60a5fa", dark, a: hexA, mix: mixHex });
  const plainBg = background(o.bg, bg, acc, dark, rule, ink);
  return {
    style,
    mode: dark ? "dark" : "light",
    glass: o.glass,
    aspect: ASPECTS[o.aspectKey],
    fg, muted, panel, rule, ink,
    accent: acc,
    bgCss: style ? [...style.layers, plainBg].join(", ") : plainBg,
    bgSolid: bg,
    font: o.bodyFont ? `"${o.bodyFont}", ${F.body}` : F.body,
    headFont: o.headingFont ? `"${o.headingFont}", ${F.head}` : F.head,
    webFonts: [...new Set([o.headingFont, o.bodyFont].filter(Boolean))],
    mono: F.mono, headW: o.headingFont ? 700 : F.w, headLs: o.headingFont ? "-.02em" : F.ls,
    radius: o.radius > 0 ? "1.2cqw" : "0",
    r: o.radius / 10 + "cqw",
    pad: style?.pad ? style.pad.split(" ").map((n) => `${+(+n * d).toFixed(2)}cqw`).join(" ") : `${5.6 * d}cqw ${6.4 * d}cqw`,
    gap: `${1.8 * d}cqw`,
    sp: d,
    chip: hexA(acc, dark ? 0.14 : 0.1),
    codeBg: dark ? "rgba(0,0,0,.35)" : panel,
    bodySize: (2 * o.bodyScale * (o.fontScale || 1)).toFixed(2) + "cqw",
    bulletSize: (1.95 * o.bodyScale * (o.fontScale || 1)).toFixed(2) + "cqw",
    titleScale: o.titleScale * (o.fontScale || 1) * (style?.titleScale ?? 1),
    anim: o.animate,
    stagger: o.stagger,
    codeSize: (1.45 * (o.codeScale || 1) * (o.fontScale || 1)).toFixed(2) + "cqw",
    tableSize: (1.6 * (o.fontScale || 1)).toFixed(2) + "cqw",
    bar: o.bar, logo: o.logo, clicks: o.clicks, nums: o.nums, footer: o.footer,
    card: o.glass ? glassCard : style?.card ? { ...style.card, blur: "none" } : { bg: panel, ring: `inset 0 0 0 1px ${rule}`, blur: "none" },
  };
}

/** A slide with light text in a light deck (or the other way round): its small text, cards and lines follow, to stay readable. */
export function slideLook(look: Look, dir: Record<string, string>): Look {
  const fg = dir.color ?? "";
  const dark = HEX.test(fg) && brightness(fg) > 0.5;
  if (!HEX.test(fg) || dark === (look.mode === "dark")) return look;
  const bg = HEX.test(dir.bg ?? "") ? dir.bg : dark ? "#18181b" : "#ffffff";
  const panel = mixHex(bg, fg, 0.1);
  const rule = hexA(fg, 0.16);
  return {
    ...look, mode: dark ? "dark" : "light", fg, muted: mixHex(fg, bg, 0.22), panel, rule, ink: dark ? "rgba(255,255,255," : "rgba(0,0,0,", codeBg: dark ? "rgba(0,0,0,.35)" : panel,
    // The accent was chosen for the other background.
    accent: Math.abs(brightness(look.accent) - brightness(bg)) < 0.3 ? mixHex(look.accent, fg, 0.6) : look.accent,
    chip: hexA(fg, 0.12), card: look.glass ? look.card : { bg: panel, ring: `inset 0 0 0 1px ${rule}`, blur: "none" },
  };
}

/** Look for thumbnails: no numbers or footer chrome. */
export const thumbLook = (look: Look): Look => ({ ...look, nums: false, footer: "" });

export const lookFromMeta = (meta: Record<string, string>) => buildLook(deckOptions(meta));
