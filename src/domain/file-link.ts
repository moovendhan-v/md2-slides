/** A link to a deck: `/app?repo=owner/name&file=decks/q3.md`. */
export function readFileLink(search: string): { repo: string; path: string } | null {
  const q = new URLSearchParams(search);
  const repo = q.get("repo") ?? "";
  const path = q.get("file") ?? "";
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || !/\.md$/i.test(path) || path.split("/").some((p) => !p || p === "." || p === "..")) return null;
  return { repo, path };
}

/** The address without the link, so that a reload doesn't open it again. */
export function withoutFileLink(href: string): string {
  const url = new URL(href);
  url.searchParams.delete("repo");
  url.searchParams.delete("file");
  return url.pathname + url.search + url.hash;
}
