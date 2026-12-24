import { describe, expect, it } from "vitest";
import names from "@/data/arch-logo-names.generated.json";
import { tileIcon } from "@/domain/arch/icon";
import { suggest } from "@/domain/suggest";
import { SNIPPET_REGISTRY } from "@/domain/suggest/blocks";
import { fuzzy } from "@/domain/suggest/fuzzy";
import { plainSnippet } from "@/domain/suggest/snippet";
import { PARTS, TOOLS } from "@/domain/suggest/tools";

/** `|` in the text is the caret. Labels, best first. */
function at(text: string, options?: Parameters<typeof suggest>[3]) {
  const i = text.indexOf("‸");
  const before = text.slice(0, i).split("\n");
  const lines = text.replace("‸", "").split("\n");
  return suggest(lines, before.length - 1, before[before.length - 1].length, options);
}
const labels = (text: string, options?: Parameters<typeof suggest>[3]) => at(text, options)?.items.map((i) => i.label) ?? [];
/** The text after taking the first suggestion. */
function take(text: string, options?: Parameters<typeof suggest>[3]) {
  const s = at(text, options)!;
  const [a, b] = text.split("‸");
  const start = a.lastIndexOf("\n") + 1 + s.from;
  return a.slice(0, start) + plainSnippet(s.items[0].insert).text + b;
}

describe("fuzzy matching", () => {
  it("wants all letters in order and prefers starts of words", () => {
    expect(fuzzy("gha", "GitHub Actions")!.hits).toEqual([0, 3, 7]);
    expect(fuzzy("xyz", "GitHub")).toBeNull();
    expect(fuzzy("post", "PostgreSQL")!.score).toBeGreaterThan(fuzzy("post", "Compose stack")?.score ?? -99);
  });
});

describe("suggestions in diagrams", () => {
  const arch = { arch: true };
  it("completes tools, by their beginning or by loose letters", () => {
    expect(labels("User => nex‸", arch)[0]).toBe("Next.js");
    expect(labels("postg‸", arch)[0]).toBe("PostgreSQL");
    expect(labels("a -> pgsql‸", arch)[0]).toBe("PostgreSQL");
    expect(labels("CI --> gha‸", arch)[0]).toBe("GitHub Actions");
    expect(labels("k8s‸", arch)).not.toContain("Kafka");
    expect(take("User => nex‸", arch)).toBe("User => Next.js");
  });
  it("offers what is already in the diagram first", () => {
    expect(labels("Billing service -> Stripe\nOrders -> bil‸", arch)[0]).toBe("Billing service");
    expect(labels("A -> B\nC -> ‸", arch).slice(0, 2)).toEqual(["A", "B"]);
    expect(labels("A -> B, ‸", arch).length).toBeGreaterThan(0);
  });
  it("offers arrows and more after a name", () => {
    expect(labels("Next.js ‸", arch).slice(0, 4)).toEqual(["->", "=>", "-->", "<->"]);
    expect(take("Next.js ‸", arch)).toBe("Next.js -> ");
    expect(labels("A -> B ‸", arch)).not.toContain("| text");
    expect(labels("GitHub ‸", arch)).toEqual(["GitHub Actions"]);
  });
  it("knows logos in brackets, directions and boxes", () => {
    expect(take("api [hon‸", arch)).toBe("api [Hono]");
    expect(take("api [hon‸]", arch)).toBe("api [Hono]");
    expect(labels("direction: ‸", arch)).toEqual(["right", "down"]);
    expect(take("  box‸", arch)).toBe("  Name {\n    inside\n  }");
  });
  it("leaves labels, comments and small text alone, and doesn't take over names of your own", () => {
    for (const t of ["A -> B: htt‸", "Hono | rou‸", "# post‸", "}‸", "‸", "Pos‸tgres"]) expect(at(t, arch), t).toBeNull();
    expect(at("A -> API‸", arch)?.sure ?? false).toBe(false);
    expect(at("A -> Shop‸", arch)!.sure).toBe(false);
    expect(at("A -> postg‸", arch)!.sure).toBe(true);
  });
  it("only offers names with a picture of their own", () => {
    for (const t of TOOLS) expect(tileIcon({ name: "x", icon: t }), t).toHaveProperty("logo");
    const offered = new Set(TOOLS.map((t) => (tileIcon({ name: "x", icon: t }) as { logo: string }).logo));
    expect([...new Set(Object.values(names))].filter((k) => !offered.has(k))).toEqual([]);
    for (const t of PARTS) expect(tileIcon({ name: t }), t).not.toEqual({ icon: "cube" });
  });
});

describe("suggestions in decks", () => {
  it("finds blocks by name, loose letters or another word", () => {
    expect(labels("# Hi\n\ncar‸")[0]).toBe("cards");
    expect(labels("tmln‸")[0]).toBe("timeline");
    expect(labels("kpi‸")).toEqual(expect.arrayContaining(["stats", "counter"]));
    expect(labels(":::tmln‸")[0]).toBe(":::timeline");
    expect(take(":::car‸")).toMatch(/^:::cards style=grid cols=3\n- /);
    expect(take("```ar‸")).toMatch(/^```arch\n[\s\S]*\n```$/);
  });
  it("completes options, values, directives and front matter", () => {
    expect(labels(":::flow style=‸")).toContain("pipeline");
    expect(labels(":::flow style=ppl‸")[0]).toBe("pipeline");
    expect(labels(":::cards ‸")).toEqual(["style=", "cols="]);
    expect(take("<!-- layout: imr‸")).toBe("<!-- layout: image-right -->");
    expect(take("<!-- layout: imr‸ -->")).toBe("<!-- layout: image-right -->");
    expect(labels("<!-- tra‸")[0]).toBe("transition:");
    expect(take("> [!w‸")).toBe("> [!WARNING] ");
    expect(labels("---\ntitle: x\nthe‸\n---")[0]).toBe("theme");
    expect(labels("---\ntheme: ‸\n---")).toContain("zinc");
  });
  it("knows diagrams inside a deck", () => {
    expect(labels("# Hi\n\n```arch\nUsers -> A\nA -> clou‸\n```")[0]).toMatch(/^Cloud/);
    expect(labels("```arch\nA -> B\n```\n\ncar‸")[0]).toBe("cards");
  });
  it("keeps quiet in prose, other code and a block's closing line", () => {
    for (const t of ["The cards‸", "The‸", "- car‸", "# car‸", "```ts\ncar‸\n```", ":::cards\n- a | b\n:::‸", "```arch\nA -> B\n```‸", "car‸ds", "ca‸"]) expect(at(t), t).toBeNull();
  });
  it("answers everywhere on an empty line when asked", () => {
    expect(labels("‸", { asked: true })).toHaveLength(SNIPPET_REGISTRY.length);
    expect(labels("‸")).toEqual([]);
  });
  it("reads snippets as text", () => {
    expect(plainSnippet("${1|a,b|} ${2:x}$3")).toEqual({ text: "a x", select: [0, 1] });
    expect(plainSnippet("\\$5 \\} ${1:a\\}b}")).toEqual({ text: "$5 } a}b", select: [5, 8] });
    for (const s of SNIPPET_REGISTRY) expect(plainSnippet(s.snippet).text, s.id).not.toMatch(/\$\{|\|\}/);
  });
});

it("offers a block when its name is typed in full, and the well-known tool first", () => {
  expect(suggest(["cards"], 0, 5)?.items[0]).toMatchObject({ label: "cards", kind: "block" });
  expect(suggest(["API -> pos"], 0, 10, { arch: true })?.items[0].label).toBe("PostgreSQL");
});
