import type { CSSProperties } from "react";
import { brightness, hexA, type CardSurface, type Look } from "@/domain/deck/look";
import { rowColor, type RowOptions } from "@/domain/deck/rows";

/** Shared style fragments so block components don't repeat surface rules. */
export const surface = (c: CardSurface, extra?: CSSProperties): CSSProperties => ({
  background: c.bg,
  boxShadow: c.ring,
  backdropFilter: c.blur,
  ...extra,
});

export const ellipsis: CSSProperties = { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "100%" };

export const mono = (font: string, extra?: CSSProperties): CSSProperties => ({ fontFamily: font, ...extra });

/** On a card filled with a colour, text and icons are dark or light, whichever can be read. */
export function onColor(look: Look, options: RowOptions): { fill?: string; look: Look } {
  const fill = rowColor(options, look.accent);
  if (!fill) return { look };
  const ink = brightness(fill) > 0.5 ? "#09090b" : "#ffffff";
  return { fill, look: { ...look, fg: ink, muted: hexA(ink, 0.72), accent: ink, chip: hexA(ink, 0.13), codeBg: hexA(ink, 0.13), rule: hexA(ink, 0.2), bgSolid: fill } };
}
