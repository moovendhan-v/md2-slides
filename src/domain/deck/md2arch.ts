import { relativeRef } from "./assets";

/**
 * Diagrams of md2arch, the sister app. It keeps a workspace in one Markdown file (or an older `.arch`
 * file) with a picture of each page beside it: `shop.md` → `shop.checkout.svg`. A slide shows the
 * picture; the workspace is where it is changed.
 */
export interface Diagram {
  picture: string;
  workspace: string;
  name: string;
}

const PICTURE = /^(.+)\.([a-z0-9-]+)\.svg$/;

/** The workspace a picture was drawn from, when the repository has it. */
export function workspaceOf(picture: string, paths: readonly string[]): string | undefined {
  const stem = PICTURE.exec(picture)?.[1];
  return stem && [`${stem}.md`, `${stem}.arch`].find((p) => paths.includes(p));
}

export const diagramsIn = (paths: readonly string[]): Diagram[] =>
  paths.flatMap((picture) => {
    const workspace = workspaceOf(picture, paths);
    if (!workspace) return [];
    const words = PICTURE.exec(picture)![2].replace(/-/g, " ");
    return [{ picture, workspace, name: words[0].toUpperCase() + words.slice(1) }];
  });

/** The picture as a deck names it. */
export const diagramRef = (deckPath: string, d: Pick<Diagram, "picture">) => encodeURI(relativeRef(deckPath, d.picture)).replace(/[()]/g, (c) => (c === "(" ? "%28" : "%29"));

/** md2arch beside this site: `arch.<suite>` under Md2Magic, on its own address otherwise. */
export const archOrigin = (here: { protocol: string; host: string }) => (/^slides\./.test(here.host) ? `${here.protocol}//${here.host.replace(/^slides\./, "arch.")}` : "https://md2arch.cybertechmind.com");

/** Opens the page a picture shows. */
export const archUrl = (origin: string, repo: string, branch: string, d: Pick<Diagram, "picture" | "workspace">) =>
  `${origin}/?${new URLSearchParams({ repo, file: d.workspace, branch, picture: d.picture.split("/").pop()! })}`;
