import { buildLook, deckOptions, slideLook } from "@/domain/deck/look";
import { listLevels } from "@/domain/deck/rows";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Block, Slide } from "@/engine/types";
import { loadNodeEngine } from "@/engine/node";
import templates from "@/data/templates.json";
import { cardGrid } from "@/domain/deck/card-grid";
import { listText, quoteCells, rowCells, rowColor, rowOptions, splitOptions } from "@/domain/deck/rows";
import { cellSpot, headSpot, readSpot, staysText, textSpot, titleSpot, writeSpot, type Spot } from "@/domain/source/spots";
import { addColumn, addRow, duplicateRow, hasRows, moveColumn, moveRow, removeColumn, removeRow, setColumnWidths, setRowOptions } from "@/domain/source/rows";
import { blockRange } from "@/domain/source/blocks";
import { headText, pageParts, setHead } from "@/domain/source/page";
import { insertBlock, readNotes, writeNotes } from "@/domain/source/slide-text";

const engine = loadNodeEngine(() => readFileSync(join(process.cwd(), "public/wasm/slide_engine_bg.wasm")));
const slides = (src: string) => engine.parse(src).slides;
const block = (src: string, k = 0): Block => slides(src).flatMap((s) => s.groups.flat())[k];

/** Every text that can be edited on a slide, with what is shown there. */
function texts(sl: Slide): [Spot, string][] {
  const out: [Spot, string][] = [];
  if (sl.title) out.push([titleSpot(sl), sl.title]);
  if (sl.kicker) out.push([headSpot(sl, "kicker"), sl.kicker]);
  if (sl.body) out.push([headSpot(sl, "body"), sl.body]);
  for (const b of sl.groups.flat()) {
    if (["heading", "para", "callout", "quote"].includes(b.type)) out.push([textSpot(b), b.text!]);
    if (b.type === "quote" && b.by) out.push([textSpot(b, "by"), b.by.replace(/^\S+\s+/, "")]);
    if (b.type === "table") for (const [k, row] of [b.head!, ...b.tableRows!].entries()) row.forEach((c, j) => out.push([cellSpot(b, k - 1, j), splitOptions(c).text]));
    else if (b.type === "list") b.rows!.forEach((r, k) => out.push([cellSpot(b, k), listText(r)]));
    else if (hasRows(b)) b.rows!.forEach((r, k) => rowCells(r).forEach((c, j) => out.push([cellSpot(b, k, j), c])));
  }
  return out;
}

describe("texts on a slide are found in the Markdown", () => {
  const decks = templates.map((t) => t.md).filter((md) => !md.includes("${"));

  it("in every built-in template: reads what is shown, and writing it back changes nothing", () => {
    let n = 0;
    for (const md of decks)
      for (const sl of slides(md))
        for (const [spot, shown] of texts(sl)) {
          expect(readSpot(md, spot), JSON.stringify(spot)).toBe(shown);
          expect(writeSpot(md, spot, shown, true)).toBe(md);
          n++;
        }
    expect(n).toBeGreaterThan(700);
  });

  it("a new text shows up in that place only", () => {
    for (const md of decks.slice(0, 12))
      slides(md).forEach((sl, i) => {
        const before = texts(sl);
        before.forEach(([spot], k) => {
          const after = texts(slides(writeSpot(md, spot, "Something **else**", true))[i]);
          expect(after.map(([, t]) => t)).toEqual(before.map(([, t], j) => (j === k ? "Something **else**" : t)));
        });
      });
  });
});

describe("writing", () => {
  const src = "# Hello ${name}\n^ Kick\n\nLead text\nover two lines\n\n:::cards style=quote\n- user | Priya N., VP Engineering | It ships. {w=2 color=accent}\n- Leo M. | Fast.\n:::\n\n> One\n> two\n- Ada\n";
  const sl = slides(src)[0];
  const [cards, quote] = sl.groups.flat();

  it("shows variables as written, and keeps them", () => {
    expect(readSpot(src, titleSpot(sl))).toBe("Hello ${name}");
    expect(writeSpot(src, titleSpot(sl), "Bye ${name}")).toContain("# Bye ${name}\n^ Kick");
  });
  it("keeps the options and the other half of a cell", () => {
    expect(quoteCells(cards.rows![0])).toEqual({ from: 1, face: "user", who: "Priya N., VP Engineering", text: "It ships." });
    expect(quoteCells(cards.rows![1])).toEqual({ from: 0, face: "", who: "Leo M.", text: "Fast." });
    expect(writeSpot(src, cellSpot(cards, 0, 1, 0), "Mia")).toContain("- user | Mia, VP Engineering | It ships. {w=2 color=accent}");
    expect(writeSpot(src, cellSpot(cards, 0, 1, 1), "CTO")).toContain("- user | Priya N., CTO | It ships. {w=2 color=accent}");
    expect(writeSpot(src, cellSpot(cards, 0, 2), "a|b\nc")).toContain("| a/b c {w=2 color=accent}");
    expect(writeSpot(src, cellSpot(cards, 1, 0, 1), "Architect")).toContain("- Leo M., Architect | Fast.");
  });
  it("puts a text written over several lines on one, once it is changed", () => {
    expect(writeSpot(src, headSpot(sl, "body"), "Shorter")).toContain("\n\nShorter\n\n:::cards");
    expect(writeSpot(src, textSpot(quote), "Three")).toContain("> Three\n- Ada");
  });
  it("adds, changes and removes who said it", () => {
    expect(readSpot(src, textSpot(quote, "by"))).toBe("Ada");
    expect(writeSpot(src, textSpot(quote, "by"), "Bo")).toContain("> two\n- Bo\n");
    expect(writeSpot(src, textSpot(quote, "by"), "", true)).toMatch(/> two\n$/);
    expect(writeSpot("> Hi", textSpot(block("> Hi"), "by"), "Bo")).toBe("> Hi\n— Bo");
  });
  it("waits with what would turn the text into something else", () => {
    expect(staysText(titleSpot(sl), "")).toBe(false);
    expect(staysText(headSpot(sl, "body"), "- a")).toBe(false);
    expect(staysText(titleSpot(sl), "- a")).toBe(true);
    expect(staysText(cellSpot(cards, 0, 2), "")).toBe(true);
    // Emptied for good: the line goes.
    expect(writeSpot(src, titleSpot(sl), "", true)).toMatch(/^\^ Kick\n/);
    expect(writeSpot("- a\n- b\n- c", cellSpot(block("- a\n- b\n- c"), 1), " ", true)).toBe("- a\n- c");
  });
});

describe("rows", () => {
  const list = "# T\n- [x] a\n- [ ] b\n\nText";
  const table = "| A | B |\n|---|:--|\n| 1 | 2 |\n| 3 | 4 {color=accent} |\n\nEnd";
  const cards = ":::cards\n- x | A | a\n\n- y | B | b {w=2}\n:::";

  it("adds one like its neighbour", () => {
    expect(addRow(list, block(list), 1)).toBe("# T\n- [x] a\n- [ ] b\n- [ ] New point\n\nText");
    expect(addRow("1. a\n2. b", block("1. a\n2. b"), 1)).toBe("1. a\n2. b\n3. New point");
    expect(addRow(cards, block(cards), 0)).toBe(":::cards\n- x | A | a\n- sparkle | New card | What it says\n\n- y | B | b {w=2}\n:::");
    expect(addRow(table, block(table), -1).split("\n")[2]).toBe("|  |  |");
    expect(addRow(table, block(table), 1).split("\n")[4]).toBe("|  |  |");
    expect(block(addRow(table, block(table), 0)).tableRows).toEqual([["1", "2"], ["", ""], ["3", "4 {color=accent}"]]);
    expect(addRow(":::cards\n:::", block(":::cards\n:::"), -1)).toBe(":::cards\n- sparkle | New card | What it says\n:::");
  });
  it("removes, copies and moves one", () => {
    expect(removeRow(cards, block(cards), 0)).toBe(":::cards\n\n- y | B | b {w=2}\n:::");
    expect(removeRow("- a\n\nEnd", block("- a\n\nEnd"), 0)).toBe("\nEnd");
    expect(removeRow(table, block(table), -1)).toBe(table);
    expect(duplicateRow(list, block(list), 0)).toContain("- [x] a\n- [x] a\n- [ ] b");
    expect(rowCells(moveRow(cards, block(cards), 1, 0).split("\n")[1])[0]).toBe("y");
    expect(moveRow(table, block(table), 0, 1)).toContain("| 3 | 4 {color=accent} |\n| 1 | 2 |");
  });
  it("counts in the whole block when only a part of it is on this slide", () => {
    const whole = block(list);
    const part: Block = { ...whole, rows: whole.rows!.slice(1), rowOffset: 1, source: whole };
    expect(readSpot(list, cellSpot(part, 0))).toBe("b");
  });
  it("sets colour and size", () => {
    const one = setRowOptions(cards, block(cards), 0, { color: "accent", h: "2" });
    expect(one).toContain("- x | A | a {color=accent h=2}");
    expect(rowCells(block(one).rows![0])).toEqual(["x", "A", "a"]);
    expect(rowOptions(block(one).rows![0])).toEqual({ color: "accent", h: "2" });
    expect(setRowOptions(cards, block(cards), 1, { w: null })).toContain("- y | B | b\n");
    expect(setRowOptions(table, block(table), 0, { color: "#f87171" })).toContain("| 1 | 2 {color=#f87171} |");
    expect(rowColor({ color: "#abc" }, "#000000")).toBe("#aabbcc");
    expect(rowColor({ color: "url(x)" }, "#000000")).toBeUndefined();
    // Only its own words are options.
    expect(rowCells("- x | A | use {name}")[2]).toBe("use {name}");
  });
  it("changes a table's columns, and keeps the colour of its rows", () => {
    expect(addColumn(table, block(table), 1)).toBe("| A | B | New |\n|---|:--|---|\n| 1 | 2 |  |\n| 3 | 4 |  {color=accent} |\n\nEnd".replace("|  {", "| {"));
    expect(removeColumn(table, block(table), 1)).toBe("| A |\n|---|\n| 1 |\n| 3 {color=accent} |\n\nEnd");
    expect(moveColumn(table, block(table), 1, 0)).toBe("| B | A |\n|:--|---|\n| 2 | 1 |\n| 4 | 3 {color=accent} |\n\nEnd");
    expect(setColumnWidths(table, block(table), { 0: 2, 1: 1 })).toContain("| A {w=2} | B |");
    expect(setColumnWidths(setColumnWidths(table, block(table), { 0: 2 }), block(table), { 0: null })).toBe(table);
  });
});

describe("cards of different sizes", () => {
  const grid = (rows: string[], args = {}) => {
    const { cols, lines } = cardGrid({ rows, args });
    return [cols, lines];
  };
  it("keeps the usual columns when all are the same", () => {
    expect([1, 2, 3, 4, 5, 6].map((n) => grid(Array(n).fill("- a | b | c")))).toEqual([[1, 1], [2, 1], [3, 1], [2, 2], [3, 2], [3, 2]]);
  });
  it("leaves as few gaps as possible", () => {
    expect(grid(["- a {h=2}", "- b", "- c"])).toEqual([2, 2]);
    expect(grid(["- a {w=2}", "- b", "- c"])).toEqual([2, 2]);
    expect(grid(["- a {w=2}", "- b"])).toEqual([3, 1]);
    expect(grid(["- a {w=2 h=2}", "- b", "- c"])).toEqual([3, 2]);
    expect(grid(["- a {w=9}", "- b"], { cols: "2" })).toEqual([2, 2]);
  });
});

describe("notes and new blocks", () => {
  const src = "---\ntitle: x\n---\n# One\n- a\n\nNote: say\nthis\n\n---\n# Two\n";
  it("reads and writes speaker notes", () => {
    expect(readNotes(src, 3)).toBe("say\nthis");
    expect(writeNotes(src, 3, "new")).toBe("---\ntitle: x\n---\n# One\n- a\n\nNote: new\n\n---\n# Two\n");
    expect(readNotes(writeNotes(src, 10, "two\n---\nlines"), 10)).toBe("two\n—\nlines");
    expect(slides(writeNotes(src, 10, "two\n---\nlines"))).toHaveLength(2);
    expect(slides(writeNotes(src, 3, ""))[0].notes).toBe("");
  });
  it("never puts a block inside another, nor under the notes", () => {
    const at = insertBlock(src, 4, ":::cards\n- a | b | c\n:::");
    expect(at.src).toContain("- a\n\n:::cards\n- a | b | c\n:::\n\nNote: say");
    expect(at.src.split("\n")[at.line]).toBe(":::cards");
    const nested = insertBlock(at.src, 7, "| A |\n|---|", 7);
    expect(nested.src).toContain(":::\n\n| A |\n|---|\n\nNote:");
    expect(insertBlock("# T\n- a\n\n- b", 0, "New", 1).src).toBe("# T\n- a\n\nNew\n\n- b");
    expect(insertBlock("", 0, "New").src).toBe("New\n");
    expect(slides(insertBlock(src, 10, "New").src)[1].body).toBe("New");
  });
});

describe("the lines of a block", () => {
  it("are all of them, for every kind", () => {
    const text = (src: string) => {
      const b = block(src);
      const { start, end, text: t } = blockRange(src, b.source ?? b);
      return [t, end - start + 1];
    };
    for (const md of [":::math\nx^2\ny\n:::", "```mermaid\ngraph TD\n---\nA-->B\n```", "```js\na\n```", "> a\n> b\n— Me", "- a\n- b", "| A |\n|---|\n| 1 |", ":::csv\na,b\n1,2\n:::", ":::cards\n- a | b\n:::", "> [!TIP] x"])
      expect(text(`# T\n${md}\n\nEnd`)).toEqual([md, md.split("\n").length]);
  });
});

describe("a slide as a page", () => {
  it("finds and writes title and kicker", () => {
    const src = "---\na: 1\n---\n<!-- bg: #111 -->\n^ Kick\n# One\nText\n\n---\n\nOnly text";
    const p = pageParts(src, 6);
    expect([headText(p.kicker), headText(p.title), p.rest.map((s) => s.kind), p.count]).toEqual(["Kick", "One", ["directive", "para"], 2]);
    expect(setHead(src, 6, "title", "Two ")).toContain("^ Kick\n# Two\nText");
    expect(setHead(src, 6, "title", "")).toContain("^ Kick\nText");
    expect(setHead(setHead(src, 10, "title", "New"), 10, "kicker", "K")).toMatch(/---\n\n# New\n\^ K\nOnly text$/);
    expect(setHead("", 0, "title", "A")).toBe("# A\n");
  });
});

describe("lists in lists", () => {
  it("counts each level on its own, however it is indented", () => {
    expect(listLevels(["1. a", "   - b", "   - c", "2. d", "    1. e", "      1. f", "3. g"])).toEqual([{ level: 0, n: 1 }, { level: 1, n: 1 }, { level: 1, n: 2 }, { level: 0, n: 2 }, { level: 1, n: 1 }, { level: 2, n: 1 }, { level: 0, n: 3 }]);
    expect(listLevels(["- a", " - b"]).map((x) => x.level)).toEqual([0, 0]);
    expect(listText("  - [x] done")).toBe("done");
  });
});

describe("a slide with its own text colour", () => {
  const light = buildLook(deckOptions({ mode: "light" }));
  it("keeps small text and cards readable when it is dark in a light deck", () => {
    const own = slideLook(light, { bg: "#0b1120", color: "#fafafa" });
    expect(own.mode).toBe("dark");
    expect(own.muted).not.toBe(light.muted);
    expect(own.panel).not.toBe(light.panel);
  });
  it("changes nothing when the colour fits the deck", () => {
    expect(slideLook(light, { color: "#18181b" })).toBe(light);
    expect(slideLook(light, {})).toBe(light);
  });
});
