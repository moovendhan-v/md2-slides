import { beforeEach, describe, expect, it, vi } from "vitest";
import { withSlidesOfDocuments } from "@/services/git/slides-of-documents";
import type { CommitRequest, GitProvider } from "@/services/git/types";
import { putSlides, slidesIn } from "../source/parts";
import { formatSource } from "../source/slides";

const DOC = `---
app: md2docs
---
# Shop

Text with  odd   spaces.

## Talk

\`\`\`\`md2slides
# One
\`\`\`js
---
\`\`\`
---
## Two
\`\`\`\`

\`\`\`md2arch
a -> b
\`\`\`

## Numbers

~~~slides
# Three
~~~
The end.
`;

describe("the slides of a document", () => {
  it("are one deck, with a line before each further block", () => {
    expect(slidesIn(DOC)).toBe("# One\n```js\n---\n```\n---\n## Two\n\n---\n\n<!-- slides 2: Numbers -->\n\n# Three\n");
  });
  it("are none in a deck, a document without them, or an example of the format", () => {
    expect(slidesIn("# One\n---\n# Two")).toBeNull();
    expect(slidesIn("---\napp: md2slides\n---\n```md2slides\n# x\n```")).toBeNull();
    expect(slidesIn("````md\n```md2slides\n# x\n```\n````")).toBeNull();
  });
  it("go back without a change to anything else", () => {
    const deck = slidesIn(DOC)!;
    expect(putSlides(DOC, deck)).toBe(DOC);
    expect(putSlides(DOC, formatSource(deck))).toContain("Text with  odd   spaces.");
    expect(putSlides(DOC, deck.replace("# Three", "# Four"))).toBe(DOC.replace("# Three", "# Four"));
    expect(putSlides(DOC, deck.replace("## Two", "## Two\n\n---\n\n## New"))).toBe(DOC.replace("## Two", "## Two\n\n---\n\n## New"));
    expect(putSlides(DOC.replace(/\n/g, "\r\n"), deck.replace("One", "1"))).toBe(DOC.replace("One", "1").replace(/\n/g, "\r\n"));
  });
  it("still go to the right block after tidying", () => {
    const back = slidesIn(putSlides(DOC, formatSource(slidesIn(DOC)!.replace("# Three", "# Four")))!)!;
    expect(back.split("<!-- slides 2")[0]).not.toContain("Four");
    expect(back.split("<!-- slides 2")[1]).toContain("Four");
  });
  it("get a longer fence when code on a slide needs it", () => {
    const doc = "# A\n\n```md2slides\n# One\n```\nafter\n";
    const out = putSlides(doc, "# One\n\n```js\nx\n```\n")!;
    expect(out).toBe("# A\n\n````md2slides\n# One\n\n```js\nx\n```\n````\nafter\n");
    expect(slidesIn(out)).toBe("# One\n\n```js\nx\n```\n");
  });
  it("are refused when it is not clear where they belong", () => {
    expect(() => putSlides(DOC, "# One\n")).toThrow(/2 places/);
  });
});

describe("a repository with documents", () => {
  let text: string;
  let sent: CommitRequest | null;
  let dirty: boolean;
  const git = () =>
    withSlidesOfDocuments(
      { readFile: async () => text, commit: async (r: CommitRequest) => ((sent = r), { sha: "1", url: "" }) } as unknown as GitProvider,
      () => dirty,
    );
  const commit = (content: string) => git().commit({ repo: "a/b", branch: "main", message: "m", changes: [{ path: "x.md", content }] });
  beforeEach(() => {
    const kept = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v) });
    [text, sent, dirty] = [DOC, null, false];
  });

  it("commits the slides into the document as it is now", async () => {
    const deck = await git().readFile("a/b", "x.md", "main");
    text = DOC.replace("The end.", "Someone else wrote this.");
    await commit(deck.replace("# One", "# First"));
    expect(sent!.changes[0].content).toBe(text.replace("# One", "# First"));
  });
  it("never writes the slides over a document that has none any more", async () => {
    const deck = await git().readFile("a/b", "x.md", "main");
    [text, dirty] = ["# Shop\n\nOnly text.\n", true];
    await expect(git().readFile("a/b", "x.md", "main")).rejects.toThrow(/taken out/);
    await expect(commit(deck)).rejects.toThrow(/taken out/);
    expect(sent).toBeNull();
    dirty = false;
    expect(await git().readFile("a/b", "x.md", "main")).toBe(text);
  });
  it("leaves decks alone", async () => {
    text = "# One\n---\n# Two\n";
    expect(await git().readFile("a/b", "x.md", "main")).toBe(text);
    await commit("# One\n");
    expect(sent!.changes[0].content).toBe("# One\n");
  });
});
