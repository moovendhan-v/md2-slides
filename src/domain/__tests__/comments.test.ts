import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { removeBlock } from "@/domain/source/blocks";
import { addComment, commentName, editComment, readComments, removeComment, removeResolved, replyTo, resolveThread, stripComments } from "@/domain/source/comments";
import { mergeText } from "@/domain/source/merge";
import { appendSegment, moveSegment, moveSlide, removeSegment } from "@/domain/source/outline-edit";
import { insertBlock } from "@/domain/source/slide-text";
import { duplicateSlide, splitAtHeadings } from "@/domain/source/slides";
import { loadNodeEngine } from "@/engine/node";

const engine = loadNodeEngine(() => readFileSync(join(process.cwd(), "public/wasm/slide_engine_bg.wasm")));
const at = "2026-12-25T10:30Z";
const DECK = "# One\nIntro\n\n- a\n- b\n\n:::stats\n- 5 | x\n:::\n\nNote: say hi\n\n---\n# Two\nEnd\n";
const lineOf = (src: string, l: string) => src.split("\n").indexOf(l);
const say = (src: string, where: { slide: number; target?: number }, text: string, author = "ana") => addComment(src, where, { author, text, at });

describe("comments", () => {
  it("are written above a block, or at the end of the slide before the notes", () => {
    const a = say(DECK, { slide: 0, target: lineOf(DECK, ":::stats") }, "Is this right?");
    expect(a).toContain("\n\n<!-- @ana 2026-12-25T10:30Z: Is this right? -->\n:::stats\n");
    const b = say(a, { slide: 0 }, "Nice slide");
    expect(b).toContain(":::\n\n<!-- @ana 2026-12-25T10:30Z: Nice slide -->\n\nNote: say hi");
    expect(readComments(b)).toMatchObject([
      { author: "ana", text: "Is this right?", about: "numbers", target: lineOf(b, ":::stats"), slide: 0, done: false },
      { text: "Nice slide", slide: 0 },
    ]);
    expect(readComments(b)[1].target).toBeUndefined();
    // The slides look as before.
    const look = (src: string) => engine.parse(src).slides.map((s) => [s.title, s.body, s.notes, s.dir, s.groups.flat().map((x) => [x.type, x.rows])]);
    expect(look(b)).toEqual(look(DECK));
    expect(engine.parse(b).problems).toEqual(engine.parse(DECK).problems);
    const c = say(b, { slide: lineOf(b, "# Two") }, "Last");
    expect(readComments(c)[2]).toMatchObject({ text: "Last", slide: lineOf(c, "# Two") });
  });

  it("are answered, resolved, changed and deleted", () => {
    let s = say(DECK, { slide: 0, target: lineOf(DECK, "- a") }, "First\nline two -->");
    s = replyTo(s, readComments(s)[0], { author: "Ben B", text: "ok", at });
    s = replyTo(s, readComments(s)[0], { author: "ana", text: "thanks", at });
    expect(readComments(s)).toMatchObject([{ text: "First\nline two →", replies: [{ author: "Ben-B", text: "ok" }, { text: "thanks" }] }]);
    const done = resolveThread(s, readComments(s)[0], true);
    expect(readComments(done)[0]).toMatchObject({ done: true, author: "ana", replies: [{}, {}] });
    expect(readComments(replyTo(done, readComments(done)[0], { author: "x", text: "again", at }))[0]).toMatchObject({ done: false, replies: [{}, {}, { text: "again" }] });
    expect(resolveThread(done, readComments(done)[0], false)).toBe(s);
    const edited = editComment(s, readComments(s)[0].replies[0], "okay");
    expect(readComments(edited)[0].replies[0]).toMatchObject({ author: "Ben-B", text: "okay" });
    expect(readComments(removeComment(s, readComments(s)[0].replies[0]))[0].replies).toHaveLength(1);
    expect(removeComment(s, readComments(s)[0])).toBe(DECK);
    expect(removeResolved(done)).toBe(DECK);
    // Found again when lines were added above.
    const moved = `---\ntitle: x\n---\n${s}`;
    expect(readComments(resolveThread(moved, readComments(s)[0], true))[0].done).toBe(true);
  });

  it("can't end the comment, start a slide or change settings", () => {
    const s = say(DECK, { slide: 0 }, "x\n---\nbg: red; layout: center --> <b>");
    expect(engine.parse(s).slides).toHaveLength(2);
    expect(engine.parse(s).slides[0]).toMatchObject({ layout: engine.parse(DECK).slides[0].layout, dir: {} });
    expect(readComments(s)[0].text).toBe("x\n---\nbg: red; layout: center → <b>");
    expect(commentName(" A: b@c <d> ")).toBe("A-b-c-d");
  });

  it("can be typed by hand, and other comments are left alone", () => {
    expect(readComments("# A\n<!-- @ana: check -->\n<!-- TODO -->\n<!-- layout: center -->\n```html\n<!-- @x: code -->\n```\n")).toMatchObject([{ author: "ana", text: "check", at: undefined }]);
  });

  it("are left out of what others get", () => {
    const s = resolveThread(say(say(DECK, { slide: 0 }, "secret"), { slide: 0, target: 3 }, "more"), readComments(say(DECK, { slide: 0 }, "secret"))[0], true);
    expect(stripComments(s)).toBe(DECK);
    expect(stripComments("```html\n<!-- @x: code -->\n```\nNote: a\n<!-- @ana: in notes -->")).toBe("```html\n<!-- @x: code -->\n```\nNote: a");
  });
});

describe("comments stay with what they are about", () => {
  const S = say(say(DECK, { slide: 0, target: lineOf(DECK, ":::stats") }, "on stats"), { slide: 0 }, "on slide");
  const about = (src: string) => readComments(src).map((t) => [t.text, t.about]);
  it("when blocks and slides move", () => {
    // One, Intro, list, comment, stats, comment, notes.
    const up = moveSegment(S, 0, 4, 0, 2);
    expect(about(up)).toEqual([["on stats", "numbers"], ["on slide", undefined]]);
    expect(lineOf(up, ":::stats")).toBeLessThan(lineOf(up, "- a"));
    // The list to where the numbers are, and to the end.
    for (const to of [4, 6]) expect(about(moveSegment(S, 0, 2, 0, to))).toEqual([["on stats", "numbers"], ["on slide", undefined]]);
    expect(about(moveSegment(S, 0, 4, 1, 9))).toEqual([["on slide", undefined], ["on stats", "numbers"]]);
    expect(readComments(moveSlide(S, 0, 1)).every((t) => t.slide > 0)).toBe(true);
  });
  it("when blocks are added", () => {
    expect(about(appendSegment(S, 0, "> [!TIP]\n> x"))).toEqual(about(S));
    expect(about(insertBlock(S, 0, "> [!TIP]\n> x").src)).toEqual(about(S));
    expect(about(insertBlock(S, 0, "> [!TIP]\n> x", lineOf(S, "- a")).src)).toEqual(about(S));
  });
  it("and go with a deleted block", () => {
    const stats = engine.parse(S).slides[0].groups.flat().find((b) => b.type === "stats")!;
    expect(about(removeBlock(S, stats))).toEqual([["on slide", undefined]]);
    expect(about(removeSegment(S, 0, 4))).toEqual([["on slide", undefined]]);
  });
  it("and aren't copied, nor left behind by a split", () => {
    expect(about(duplicateSlide(S, engine.parse(S), 0))).toEqual(about(S));
    const h = say("# T\n\ntext\n\n## A\nx\n\n## B\ny\n", { slide: 0, target: 7 }, "on B");
    const split = splitAtHeadings(h, engine.parse(h), 0);
    expect(split).toMatch(/---\n\n<!-- @ana [^\n]*on B -->\n## B/);
  });
});

describe("two people at once", () => {
  const L = lineOf(DECK, ":::stats");
  const both = (mine: string, theirs: string, base = DECK) => mergeText(base, mine, theirs);
  it("both comments are kept", () => {
    const here = both(say(DECK, { slide: 0, target: L }, "mine"), say(DECK, { slide: 0, target: L }, "theirs", "ben"))!;
    expect(readComments(here).map((t) => t.text)).toEqual(["theirs", "mine"]);
    const slide = both(say(DECK, { slide: 0 }, "mine"), say(DECK, { slide: 0 }, "theirs", "ben"))!;
    expect(readComments(slide).map((t) => [t.text, t.target])).toEqual([["theirs", undefined], ["mine", undefined]]);
    const base = say(DECK, { slide: 0, target: L }, "root");
    const t = readComments(base)[0];
    const answered = both(resolveThread(base, t, true), replyTo(base, t, { author: "ben", text: "yes", at }), base)!;
    expect(readComments(answered)).toMatchObject([{ done: true, replies: [{ text: "yes" }] }]);
  });
  it("edits in different places are joined, in the same place they aren't", () => {
    expect(both(DECK.replace("Intro", "Hello"), DECK.replace("End", "Fin"))).toBe(DECK.replace("Intro", "Hello").replace("End", "Fin"));
    expect(both(DECK.replace("Intro", "Hello"), DECK.replace("Intro", "Hi"))).toBeNull();
    expect(both(DECK.replace("- b\n", "- b\n- c\n"), DECK.replace("- b\n", "- b\n- d\n"))).toBeNull();
    expect(both(DECK.replace("Intro\n", ""), DECK.replace("End", "Fin"))).toBe(DECK.replace("Intro\n", "").replace("End", "Fin"));
  });
  it("tidying on commit is no change", () => {
    const messy = DECK.replace("Intro", "Intro   ").replace("- b\n\n", "- b\n\n\n\n");
    expect(both(messy.replace("Intro   ", "Hello"), DECK, messy)).toBe(DECK.replace("Intro", "Hello"));
  });
});
