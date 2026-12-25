import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import codeTemplates from "@/data/code-templates.json";
import community from "@/data/community.generated.json";
import snippets from "@/data/snippets.json";
import templates from "@/data/templates.json";
import { createLibrary, example, libraryItems } from "../search/library";
import { syntaxFor, syntaxSections } from "../search/syntax";

const items = libraryItems({ templates: [...templates, ...community.templates], layouts: codeTemplates, blocks: snippets });
const library = createLibrary(items);
const ids = (q: string, o = {}) => library.search(q, o).map((h) => h.id);

describe("library search", () => {
  it("gives everything an id of its own", () => expect(new Set(items.map((i) => i.id)).size).toBe(items.length));

  it.each([
    ["make a talk about kubernetes for my team", "kubernetes-basics"],
    ["k8s", "kubernetes-basics"],
    ["sql joins", "sql-joins-by-example"],
    ["n+1 query problem", "the-n-plus-one-problem"],
    ["login with oauth", "login-with-oauth"],
    ["post mortem of an outage", "incident-review"],
    ["on-call", "first-time-on-call"],
    ["ssh", "ssh-keys-explained"],
    ["undo a git commit", "git-undo-guide"],
    ["time zones", "time-zones-for-developers"],
  ])("%s", (q, id) => expect(ids(q)).toContain(id));

  it("finds one kind only, and as many as asked for", () => {
    expect(library.search("code", { kind: "layout", limit: 3 }).map((h) => h.kind)).toEqual(["layout", "layout", "layout"]);
    expect(library.search("chart", { kind: "block" }).every((h) => h.kind === "block")).toBe(true);
    expect(library.search("code", { limit: 999 })).toHaveLength(20);
  });
  it("gives a deck with its design, in one front matter", () => {
    expect(example(library, "tech-talk")!.markdown).toMatch(/^---\ntheme: zinc\n[\s\S]*style: loud\n[\s\S]*speaker: Your Name\nevent: DevConf\n---\n\^ /);
    expect(example(library, "kubernetes-basics")!.markdown).toMatch(/^---\n[\s\S]*style: waves\n[\s\S]*?---\n/);
  });
  it("finds nothing for nothing", () => {
    expect(ids("")).toEqual([]);
    expect(ids("the of and")).toEqual([]);
    expect(ids("zzxxqq")).toEqual([]);
  });
  it("stays short, whatever is asked", () => expect(JSON.stringify(library.search("developer code api git")).length).toBeLessThan(2000));
  it("returns an example that says how to use it", () => {
    expect(example(library, "ssh-keys-explained")?.markdown).toContain("ssh-keygen");
    expect(example(library, "custom:binary-tree")).toMatchObject({ kind: "layout", use: expect.stringContaining("custom:binary-tree") });
    expect(example(library, "nope")).toBeNull();
  });
});

describe("syntax by topic", () => {
  const spec = readFileSync("public/llms-full.txt", "utf8");
  it("gives the whole specification without a topic", () => expect(syntaxFor(spec)).toBe(spec));
  it("gives only the parts asked for", () => {
    const s = syntaxFor(spec, "basics, charts");
    expect(s).toContain("## File structure");
    expect(s).toContain("### Chart");
    expect(s).not.toContain("### Architecture diagrams");
    expect(s.length).toBeLessThan(spec.length / 2);
  });
  it("says what it doesn't know, and what there is", () => expect(syntaxFor(spec, "holograms")).toMatch(/Not found: holograms\.[^]*Topics: basics, .*Chart/));
  it("doesn't take a # in an example for a heading", () => expect(syntaxSections("## A\n```\n## not one\n```\n## B\nb").map((s) => s.title)).toEqual(["A", "B"]));
});
