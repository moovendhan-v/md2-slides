import { resolveRelative } from "./queries";

/** Images kept in the deck's own repository, written as paths in the Markdown. */

const IMAGE = /\.(png|jpe?g|svg|webp|gif|avif|ico)$/i;

/** A path to an image file, as opposed to a full URL or an embedded image. */
export const isRepoImage = (ref: string | undefined): ref is string => !!ref && !/^([a-z][\w+.-]*:|\/\/)/i.test(ref) && IMAGE.test(ref);

/** Any reference that can be shown as an image: a path, a web address or an embedded image. */
export const isImage = (ref: string | undefined): ref is string => !!ref && (/^(https?:\/\/|data:image\/)/i.test(ref) || isRepoImage(ref));

/**
 * Where in the repository an image path can point: relative to the deck first (as on GitHub),
 * then from the repository's root (how md2slides wrote uploads before).
 */
export function assetCandidates(deckPath: string, ref: string): string[] {
  const root = ref.replace(/^(\.?\/)+/, "");
  return [...new Set(ref.startsWith("/") ? [root] : [resolveRelative(deckPath, ref), root])];
}

/** The path to write in a deck for a repository file: `decks/q3.md` + `assets/a.png` → `../assets/a.png`. */
export function relativeRef(deckPath: string, target: string): string {
  const from = deckPath.split("/").slice(0, -1);
  const to = target.split("/");
  let same = 0;
  while (same < from.length && same < to.length - 1 && from[same] === to[same]) same++;
  const up = "../".repeat(from.length - same);
  return (up || "./") + to.slice(same).join("/");
}
