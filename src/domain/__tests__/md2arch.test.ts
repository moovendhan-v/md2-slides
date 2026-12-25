import { describe, expect, it } from "vitest";
import { assetCandidates } from "../deck/assets";
import { archOrigin, archUrl, diagramsIn, workspaceOf } from "../deck/md2arch";
import { readFileLink, readNewLink, withoutFileLink } from "../file-link";

describe("links to a deck", () => {
  it("names a Markdown file of a repository, and nothing else", () => {
    expect(readFileLink("?repo=ada/notes&file=decks/a%20b.md")).toEqual({ repo: "ada/notes", path: "decks/a b.md" });
    for (const bad of ["", "?repo=ada&file=a.md", "?repo=ada/notes", "?repo=ada/notes&file=../a.md", "?repo=ada/notes&file=/a.md", "?repo=ada/notes&file=a.svg"]) expect(readFileLink(bad), bad).toBeNull();
    expect(withoutFileLink("https://x.dev/app?repo=a/b&file=c.md&z=1#k")).toBe("/app?z=1#k");
  });
});

describe("links to something new", () => {
  it("name a repository, and maybe a diagram", () => {
    expect(readNewLink("?repo=ada/notes")).toEqual({ repo: "ada/notes" });
    expect(readNewLink("?repo=ada/notes&diagram=docs/a.x.svg")).toEqual({ repo: "ada/notes", diagram: "docs/a.x.svg" });
    for (const other of ["", "?repo=ada", "?repo=ada/notes&file=a.md", "?repo=ada/notes&diagram=a.md"]) expect(readNewLink(other), other).toBeNull();
    expect(withoutFileLink("https://x.dev/app?repo=a/b&diagram=c.svg")).toBe("/app");
  });
});

describe("diagrams of md2arch", () => {
  const paths = ["docs/architecture/shop.md", "docs/architecture/shop.check-out.svg", "old.arch", "old.flow.svg", "logo.svg", "x.dark.svg"];
  it("are told apart by the workspace beside the picture", () => {
    expect(diagramsIn(paths).map((d) => [d.name, d.workspace])).toEqual([["Check out", "docs/architecture/shop.md"], ["Flow", "old.arch"]]);
    expect(workspaceOf("x.dark.svg", paths)).toBeUndefined();
  });
  it("open in the md2arch of the same suite", () => {
    expect(archOrigin({ protocol: "https:", host: "slides.md2magic.example.com" })).toBe("https://arch.md2magic.example.com");
    expect(archOrigin({ protocol: "https:", host: "md2slides.cybertechmind.com" })).toBe("https://md2arch.cybertechmind.com");
    const url = new URL(archUrl("https://x.dev", "ada/notes", "main", { workspace: "a b.md", picture: "d/a b.flow.svg" }));
    expect(Object.fromEntries(url.searchParams)).toEqual({ repo: "ada/notes", file: "a b.md", branch: "main", picture: "a b.flow.svg" });
  });
  it("are found when the link is written for GitHub", () => {
    expect(assetCandidates("decks/q.md", "../my%20shop.flow.svg")).toContain("my shop.flow.svg");
    expect(assetCandidates("decks/q.md", "100%.png")).toEqual(["decks/100%.png", "100%.png"]);
  });
});
