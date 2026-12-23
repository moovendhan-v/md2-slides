import { isImage, isRepoImage, relativeRef } from "@/domain/deck/assets";
import { cleanFont } from "@/domain/deck/web-fonts";
import { removeMeta, writeMeta } from "@/domain/source/frontmatter";

/**
 * A repository's brand: one logo, set of colours and fonts for all its decks. Kept as a JSON file
 * in the repository, so it is versioned with the decks and shared with everyone who works on them.
 */
export interface BrandKit {
  /** An image in the repository (from its root), a web address, or plain text. */
  logo: string;
  accent: string;
  background: string;
  text: string;
  headingFont: string;
  bodyFont: string;
  footer: string;
  /** Give new decks this brand. */
  auto: boolean;
}

export const BRAND_PATH = ".md2slides/brand.json";

export const EMPTY_KIT: BrandKit = { logo: "", accent: "#60a5fa", background: "", text: "", headingFont: "", bodyFont: "", footer: "", auto: true };

export const isHex = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
const line = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Read a kit file, keeping only valid values. Null when it isn't one. */
export function parseKit(json: string): BrandKit | null {
  let v: Record<string, unknown>;
  try {
    v = JSON.parse(json);
  } catch {
    return null;
  }
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  return {
    logo: line(v.logo, 500),
    accent: isHex(v.accent) ? v.accent : EMPTY_KIT.accent,
    background: isHex(v.background) ? v.background : "",
    text: isHex(v.text) ? v.text : "",
    headingFont: cleanFont(line(v.headingFont, 40)),
    bodyFont: cleanFont(line(v.bodyFont, 40)),
    footer: line(v.footer, 120),
    auto: v.auto !== false,
  };
}

export const kitJson = (kit: BrandKit) => `${JSON.stringify(kit, null, 2)}\n`;

/** Write the kit into a deck's front matter. Settings the kit leaves empty go back to the theme's. */
export function applyKit(src: string, kit: BrandKit, deckPath: string): string {
  const values: Record<string, string> = {
    logo: isRepoImage(kit.logo) ? relativeRef(deckPath, kit.logo) : kit.logo,
    accent: kit.accent,
    bgColor: kit.background,
    textColor: kit.text,
    headingFont: kit.headingFont,
    bodyFont: kit.bodyFont,
    footer: kit.footer,
  };
  return Object.entries(values).reduce((s, [k, v]) => (v ? writeMeta(s, k, v) : removeMeta(s, k)), src);
}

export { isImage };
