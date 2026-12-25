/** A link to a deck: `/app?repo=owner/name&file=decks/q3.md`. */
export function readFileLink(search: string): { repo: string; path: string } | null {
  const q = new URLSearchParams(search);
  const repo = q.get("repo") ?? "";
  const path = q.get("file") ?? "";
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || !/\.md$/i.test(path) || path.split("/").some((p) => !p || p === "." || p === "..")) return null;
  return { repo, path };
}

/**
 * A link to something new: `/app?repo=owner/name` starts a deck in that repository, and
 * `&diagram=docs/architecture/shop.checkout.svg` puts that diagram of md2arch on its first slide.
 */
export function readNewLink(search: string): { repo: string; diagram?: string } | null {
  const q = new URLSearchParams(search);
  const repo = q.get("repo") ?? "";
  const diagram = q.get("diagram") || undefined;
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || q.has("file") || (diagram && !/\.svg$/i.test(diagram))) return null;
  return { repo, diagram };
}

/** The address without the link, so that a reload doesn't open it again. */
export function withoutFileLink(href: string): string {
  const url = new URL(href);
  url.searchParams.delete("repo");
  url.searchParams.delete("file");
  url.searchParams.delete("diagram");
  return url.pathname + url.search + url.hash;
}
