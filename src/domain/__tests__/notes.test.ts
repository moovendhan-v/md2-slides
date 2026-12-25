import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { stripNotes } from "@/domain/source/notes";
import { loadNodeEngine } from "@/engine/node";

const engine = loadNodeEngine(() => readFileSync(join(process.cwd(), "public/wasm/slide_engine_bg.wasm")));
/** What is on the slides, whatever line it is on. */
const look = (src: string) => engine.parse(src).slides.map((s) => [s.title, s.kicker, s.body, s.layout, s.dir, s.groups.map((g) => g.map((b) => ({ ...b, line: 0 })))]);

function check(src: string) {
  const out = stripNotes(src);
  expect(look(out)).toEqual(look(src));
  expect(engine.parse(out).slides.map((s) => s.notes).join("")).toBe("");
  return out;
}

describe("stripNotes", () => {
  it("takes the notes out, up to the end of the slide", () => {
    expect(check("---\ntitle: x\nnote: meta\n---\n# A\ntext\n\nNote: secret\nmore secret\n\n- secret\n---\n# B\n  NOTE: secret")).toBe("---\ntitle: x\nnote: meta\n---\n# A\ntext\n\n---\n# B\n");
  });
  it("leaves what only looks like notes", () => {
    const src = "# A\n```md\nNote: shown\n---\nNote: shown\n```\n:::terminal\nnote: shown\n:::\nA Note: shown\n";
    expect(check(src)).toBe(src);
  });
  it("goes by the engine where blocks are not closed", () => {
    expect(check("# A\n:::cards\n- a | b\n---\n# B\nx\nNote: secret")).not.toContain("secret");
    // A code mark in the notes does not hide the next slide.
    expect(check("# A\nx\nNote: secret\n```\nsecret\n---\n# B\ny\nNote: secret\n---\n# C")).toBe("# A\nx\n\n---\n# B\ny\n\n---\n# C");
  });
  it("leaves every slide of the decks here as it was", () => {
    for (const f of ["e2e/tour.md", ...readdirSync("community/templates", { recursive: true }).map((p) => `community/templates/${p}`).filter((p) => p.endsWith(".md"))]) check(readFileSync(f, "utf8"));
  });
});
