import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Block } from "@/engine/types";
import templates from "@/data/templates.json";
import { loadNodeEngine } from "@/engine/node";
import { moveBlock, placeBlock, stepPlace, type Beside } from "@/domain/source/arrange";
import { setDirective } from "@/domain/source/directives";

const engine = loadNodeEngine(() => readFileSync(join(process.cwd(), "public/wasm/slide_engine_bg.wasm")));
const slides = (src: string) => engine.parse(src).slides;
const blocks = (src: string) => slides(src).flatMap((s) => s.groups.flat());
const find = (src: string, text: string): Block => blocks(src).find((b) => JSON.stringify(b).includes(text))!;
/** The deck as slides of columns of block types, or their text. */
const shape = (src: string) => slides(src).map((s) => s.groups.filter((g) => g.length).map((g) => g.map((b) => b.text ?? b.type)));
const move = (src: string, what: string, side: Beside["side"], to: string) => {
  const target = find(src, to);
  const r = moveBlock(src, find(src, what), { line: target.line, side }, target);
  // It says where the block is.
  expect(blocks(r.src).find((b) => b.line === r.line), r.src).toMatchObject({ type: find(src, what).type });
  return r.src;
};

const DECK = `---
theme: slate
---
<!-- cols: 60 40 -->
# One

### Alpha

:::cards
- a | Card | Text
:::

|||

> A quote
— Ana

![pic](x.png)

Note: Say hello.

---
# Two

- Point
`;

describe("moving a block", () => {
  it("above and below another, and nothing else changes", () => {
    const next = move(DECK, "Card", "before", "Alpha");
    expect(shape(next)).toEqual([[["cards", "Alpha"], ["A quote", "image"]], [["list"]]]);
    expect(next).toBe(DECK.replace("### Alpha\n\n:::cards\n- a | Card | Text\n:::\n", ":::cards\n- a | Card | Text\n:::\n\n### Alpha\n"));
    // And back again.
    expect(move(next, "Card", "after", "Alpha")).toBe(DECK);
  });
  it("into the other column, taking along who said a quote", () => {
    const next = move(DECK, "A quote", "after", "Card");
    expect(shape(next)[0]).toEqual([["Alpha", "cards", "A quote"], ["image"]]);
    expect(next).toContain("> A quote\n— Ana");
    expect(next).toContain("cols: 60 40");
  });
  it("into a new column, which has no width yet", () => {
    for (const [side, columns] of [["left", [["Alpha"], ["cards"], ["A quote", "image"]]], ["right", [["cards"], ["Alpha"], ["A quote", "image"]]]] as const) {
      const next = move(DECK, "Alpha", side, "Card");
      expect(shape(next)[0]).toEqual(columns);
      expect(next).not.toContain("cols");
      expect(next).toContain("# One");
    }
  });
  it("closes a column that is left empty", () => {
    let next = move(DECK, "A quote", "before", "Alpha");
    next = move(next, "pic", "after", "Card");
    expect(shape(next)[0]).toEqual([["A quote", "Alpha", "cards", "image"]]);
    expect(next).not.toContain("|||");
    expect(next).not.toContain("cols");
    expect(slides(next)[0].notes.trim()).toBe("Say hello.");
  });
  it("to another slide and back", () => {
    let next = move(DECK, "pic", "before", "Point");
    expect(shape(next)).toEqual([[["Alpha", "cards"], ["A quote"]], [["image", "list"]]]);
    expect(slides(next).map((s) => s.notes.trim())).toEqual(["Say hello.", ""]);
    next = move(next, "pic", "after", "A quote");
    expect(next).toBe(DECK);
    // Dropped on the slide itself it goes to its end, above the notes.
    const list = find(DECK, "Point");
    const r = moveBlock(DECK, list, { slide: slides(DECK)[0].startLine });
    expect(shape(r.src)[0]).toEqual([["Alpha", "cards"], ["A quote", "image", "list"]]);
    expect(blocks(r.src).find((b) => b.line === r.line)?.type).toBe("list");
    const down = moveBlock(DECK, find(DECK, "Card"), { slide: slides(DECK)[1].startLine });
    expect(shape(down.src)).toEqual([[["Alpha"], ["A quote", "image"]], [["list", "cards"]]]);
  });
  it("keeps the comments about it", () => {
    const src = "# A\n\n<!-- @ana: Right? -->\n### One\n\n### Two\n";
    expect(move(src, "One", "after", "Two")).toBe("# A\n\n### Two\n\n<!-- @ana: Right? -->\n### One\n");
  });
  it("does nothing where it already is", () => {
    const a = find(DECK, "Alpha");
    expect(moveBlock(DECK, a, { line: a.line, side: "after" }, a).src).toBe(DECK);
    expect(moveBlock(DECK, a, { line: find(DECK, "Card").line, side: "before" }, find(DECK, "Card")).src).toBe(DECK);
  });
  it("loses nothing in any built-in template", () => {
    const words = (s: string) => s.split("\n").map((l) => l.trim()).filter((l) => l && l !== "|||" && !/^<!--.*cols:/.test(l)).sort();
    let n = 0;
    for (const { md } of templates)
      for (const s of slides(md)) {
        const all = s.groups.flat();
        for (const b of all)
          for (const to of slides(md)) {
            const r = moveBlock(md, b, { slide: to.startLine });
            expect(words(r.src)).toEqual(words(md));
            expect(r.src.split("\n")[r.line]).toBe(md.split("\n")[b.line]);
          }
        for (const b of all)
          for (const t of all)
            for (const side of ["before", "after", "left", "right"] as const) {
              if (b === t) continue;
              const r = moveBlock(md, b, { line: t.line, side }, t);
              expect(words(r.src)).toEqual(words(md));
              expect(r.src.split("\n")[r.line]).toBe(md.split("\n")[b.line]);
              expect(slides(r.src)).toHaveLength(slides(md).length);
              n++;
            }
      }
    expect(n).toBeGreaterThan(300);
  });
});

describe("one step with the keys", () => {
  const step = (src: string, what: string, dir: "up" | "down" | "left" | "right") => {
    const s = stepPlace(slides(src)[0], find(src, what), dir);
    return s && shape(moveBlock(src, find(src, what), s.place, s.target).src)[0];
  };
  it("goes through the columns and makes new ones", () => {
    expect(step(DECK, "Alpha", "up")).toBeNull();
    expect(step(DECK, "Alpha", "down")).toEqual([["cards", "Alpha"], ["A quote", "image"]]);
    expect(step(DECK, "Alpha", "right")).toEqual([["cards"], ["Alpha", "A quote", "image"]]);
    expect(step(DECK, "pic", "left")).toEqual([["Alpha", "image", "cards"], ["A quote"]]);
    expect(step(DECK, "pic", "right")).toEqual([["Alpha", "cards"], ["A quote"], ["image"]]);
    expect(step("# A\n\n### One\n", "One", "right")).toBeNull();
  });
});

describe("putting in a new block", () => {
  it("next to another, or at the end of the slide", () => {
    const t = find(DECK, "Alpha");
    const at = (side: Beside["side"]) => placeBlock(DECK, "- New", { line: t.line, side }, t);
    expect(shape(at("before").src)[0]).toEqual([["list", "Alpha", "cards"], ["A quote", "image"]]);
    expect(shape(at("right").src)[0]).toEqual([["Alpha", "cards"], ["list"], ["A quote", "image"]]);
    expect(at("right").src).not.toContain("cols");
    for (const side of ["before", "after", "left", "right"] as const) expect(at(side).src.split("\n")[at(side).line]).toBe("- New");
    expect(shape(placeBlock(DECK, "- New", { slide: slides(DECK)[0].startLine }).src)[0]).toEqual([["Alpha", "cards"], ["A quote", "image", "list"]]);
  });
});

it("a directive is never written into the slide that follows a short one", () => {
  const src = "# A\n---\n<!-- bg: #111111 -->\n# B\n";
  expect(setDirective(src, slides(src)[0], "pad", "4 6")).toBe("<!-- pad: 4 6 -->\n# A\n---\n<!-- bg: #111111 -->\n# B\n");
});
