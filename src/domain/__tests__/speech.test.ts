import { describe, expect, it } from "vitest";
import type { Block, Slide } from "@/engine/types";
import { deckOptions } from "@/domain/deck/look";
import { notesText, pieces, shortOf, speechOf, spoken } from "@/domain/deck/speech";

const o = deckOptions({});
const list: Block = { type: "list", line: 2, rows: ["- The shop answers at once", "- Nothing is **lost**", "- Orders are saved [once](https://x.y)"] };
const slide = (notes = "", extra: Partial<Slide> = {}): Slide => ({ startLine: 0, title: "Why a queue", titleLine: 0, kicker: "", body: "", groups: [[list]], notes, layout: "", dir: {}, ...extra });
const texts = (s: Slide, notes = false) => speechOf([s], 0, o, notes).map((l) => l.text);

describe("speechOf", () => {
  it("says the title, then every point, and knows where each is", () => {
    const lines = speechOf([slide()], 0, o);
    expect(lines.map((l) => l.text)).toEqual(["Why a queue", "The shop answers at once", "Nothing is lost", "Orders are saved once"]);
    expect(lines.map((l) => l.at)).toEqual([{ head: true }, { block: 0, row: 0 }, { block: 0, row: 1 }, { block: 0, row: 2 }]);
  });

  it("follows what the notes say about a point", () => {
    const lines = speechOf([slide("@audio 1: No waiting.\n@skip 2\n@pause 1: 3\n@stop 3")], 0, o);
    expect(lines.map((l) => l.text)).toEqual(["Why a queue", "No waiting.", "Orders are saved once"]);
    expect(lines[1].pause).toBe(3);
    expect(lines[2].stop).toBe(true);
  });

  it("waits as long as it says, also not at all, and 2 seconds where it does not say", () => {
    const lines = speechOf([slide("@pause 1: 0\n@pause 2\n@pause 3: 999")], 0, o);
    expect(lines.map((l) => l.pause)).toEqual([undefined, 0, 2, 60]);
  });

  it("without a number: the title, or the end of the slide", () => {
    const lines = speechOf([slide("@audio: Let me explain.\n@stop")], 0, o);
    expect(lines[0].text).toBe("Let me explain.");
    expect(lines.map((l) => !!l.stop)).toEqual([false, false, false, true]);
  });

  it("reads the notes instead, each sentence about the point it shares its words with", () => {
    const lines = speechOf([slide("Welcome everyone. Look, nothing is ever lost here.\n@stop 2")], 0, o, true);
    expect(lines.map((l) => [l.text, l.at])).toEqual([["Welcome everyone.", null], ["Look, nothing is ever lost here.", { block: 0, row: 1 }]]);
    expect(lines[1].stop).toBe(true);
  });

  it("reads the slide where there are no notes, or only marks", () => {
    expect(texts(slide("@pause 1: 2"), true)).toHaveLength(4);
  });

  it("reveals what it speaks about", () => {
    const lines = speechOf([slide("", { dir: { clicks: "true" }, groups: [[{ type: "para", line: 1, text: "First" }, list]] })], 0, o);
    expect(lines.map((l) => l.clicks)).toEqual([0, 1, 2, 2, 2]);
  });

  it("counts points over all parts of a long slide, and says its title once", () => {
    const part = (rowOffset: number, rows: string[], notes: string, k: number) => slide(notes, { sourceIndex: 0, part: k, parts: 2, groups: [[{ ...list, rows, rowOffset }]] });
    const slides = [part(0, ["- One", "- Two"], "@stop 3\n@pause", 0), part(2, ["- Three", "- Four"], "", 1)];
    expect(speechOf(slides, 0, o).map((l) => l.text)).toEqual(["Why a queue", "One", "Two"]);
    const second = speechOf(slides, 1, o);
    expect(second.map((l) => [l.text, l.at, !!l.stop, l.pause])).toEqual([["Three", { block: 0, row: 2 }, true, undefined], ["Four", { block: 0, row: 3 }, false, 2]]);
  });

  it("always has something for a slide", () => {
    expect(speechOf([slide("", { title: "", groups: [] })], 0, o)).toEqual([{ text: "", at: null, clicks: 0 }]);
    expect(speechOf([slide("@skip 0\n@skip 1\n@skip 2\n@skip 3")], 0, o)).toHaveLength(1);
    expect(speechOf([], 0, o)).toEqual([]);
  });

  it("reads cards and numbers without their icons", () => {
    const g: Block[] = [{ type: "cards", line: 1, rows: ["- rocket | Fast | Ready in a second {w=2}"] }, { type: "stats", line: 4, rows: ["- 40% | faster"] }];
    expect(texts(slide("", { groups: [g] })).slice(1)).toEqual(["Fast. Ready in a second", "40%, faster"]);
  });
});

it("spoken leaves out what is only there for the eye", () => {
  expect(spoken("**Push** to `main` → [deploy](https://a.b) 🚀 snake_case_name")).toBe("Push to main to deploy snake_case_name");
});

it("pieces keeps every word and never goes over the limit", () => {
  const long = "One short sentence. Version 1.5 is out! " + "word ".repeat(100) + "end.";
  const all = pieces(long, 80);
  expect(all.join(" ").replace(/\s+/g, " ")).toBe(long);
  expect(Math.max(...all.map((p) => p.length))).toBeLessThanOrEqual(80);
});

it("notesText hides the marks from the presenter's notes", () => {
  expect(notesText("Say hello.\n@pause 2: 3\n@stop\nMail me@audio.com")).toBe("Say hello.\nMail me@audio.com");
});

it("shortOf says the title and the first points, while everything is shown", () => {
  const lines = speechOf([slide()], 0, o);
  expect(shortOf(lines)).toEqual([{ text: "Why a queue. The shop answers at once", at: null, clicks: lines.at(-1)!.clicks, pause: 1.4 }]);
  expect(shortOf(lines, 10)[0].text).toBe("Why a queue");
  expect(shortOf([{ text: "", at: null, clicks: 0 }])).toEqual([{ text: "", at: null, clicks: 0 }]);
});
