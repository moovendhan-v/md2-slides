import { useSyncExternalStore } from "react";
import { archDiagram } from "@/domain/arch";
import { boxIcon, tileIcon } from "@/domain/arch/icon";
import type { Slide } from "@/engine/types";

interface Logo {
  w: number;
  h: number;
  body: string;
}
export type Logos = Record<string, Logo>;

/** Logos of architecture diagrams. They are half a megabyte, so they are loaded with the first diagram. */
let logos: Logos = {};
let loading: Promise<void> | null = null;
let complete = false;
const listeners = new Set<() => void>();

function add(more: Logos) {
  logos = { ...logos, ...more };
  listeners.forEach((l) => l());
}

export function loadLogos(): Promise<void> {
  if (complete) return Promise.resolve();
  loading ??= import("@/data/arch-logos.generated.json").then(
    (m) => {
      complete = true;
      add((m.default ?? m) as Logos);
    },
    () => {
      // Offline for a moment: the next diagram tries again.
      loading = null;
    },
  );
  return loading;
}

/** Resolves when no logos are on their way any more (exports wait for this). */
export const logosSettled = () => loading ?? Promise.resolve();

/** Logos that came with the file (HTML export). */
export const seedLogos = (some: Logos | undefined) => some && add(some);

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
export const useLogos = () => useSyncExternalStore(subscribe, () => logos, () => logos);

const svgOf = (l: Logo) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${l.w}" height="${l.h}" viewBox="0 0 ${l.w} ${l.h}">${l.body}</svg>`;

const urls = new WeakMap<Logo, string>();
/** As an image: the SVG can't reach the page, and ids inside different logos don't clash. */
export function logoUrl(l: Logo): string {
  let url = urls.get(l);
  if (!url) urls.set(l, (url = `data:image/svg+xml,${encodeURIComponent(svgOf(l))}`));
  return url;
}

/** A loaded logo as an SVG file. */
export const logoSvg = (key: string): string | undefined => logos[key] && svgOf(logos[key]);

/** The logos a deck uses, to send along with an exported file. */
export async function logosFor(slides: Pick<Slide, "groups">[]): Promise<Logos | undefined> {
  const keys = new Set<string>();
  for (const b of slides.flatMap((s) => s.groups.flat()).filter((x) => x.arch)) {
    const d = archDiagram(b.code ?? []);
    for (const i of [...d.nodes.map((n) => tileIcon(n.node)), ...d.groups.map((g) => boxIcon(g.group))]) if (i && "logo" in i) keys.add(i.logo);
  }
  if (!keys.size) return undefined;
  await loadLogos();
  return Object.fromEntries([...keys].filter((k) => logos[k]).map((k) => [k, logos[k]]));
}
