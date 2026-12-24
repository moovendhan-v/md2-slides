import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Block, Deck, Slide } from "@/engine/types";
import { loadNodeEngine } from "@/engine/node";
import { deckOptions } from "@/domain/deck/look";
import { paginate } from "@/domain/deck/paginate";
import { slideUnits } from "@/domain/deck/units";
import { setDirective } from "@/domain/source/directives";
import { authored, movePage, separatePages } from "@/domain/source/pages";

const engine = loadNodeEngine(() => readFileSync(join(process.cwd(), "public/wasm/slide_engine_bg.wasm")));
const show = (src: string): Deck => {
  const d = engine.parse(src);
  return paginate(d, deckOptions(d.meta));
};

/** What is seen of a slide: everything but where it stands in the text. A paragraph that comes first is a slide's lead text. */
const seen = (s: Slide) => ({
  title: s.title, kicker: s.kicker, notes: s.notes.trim(), layout: s.layout, dir: { ...s.dir, split: undefined },
  blocks: [...(s.body ? [{ type: "para", text: s.body } as Block] : []), ...s.groups.flat()].map((b: Block) => [b.type, b.text, b.title, b.lang, b.by, b.args, b.rows, b.code, b.head, b.tableRows]),
});
const all = (src: string) => {
  let at = authored(src, show(src));
  const deck = show(src);
  for (let i = deck.slides.length - 1; i >= 0; i--) if ((deck.slides[i].parts ?? 1) > 1 && !deck.slides[i].part) at = separatePages(at, deck, i, show);
  return at;
};
const same = (src: string) => {
  const [before, at] = [show(src), all(src)];
  const after = show(at.src);
  expect(after.slides.map(seen)).toEqual(before.slides.map(seen));
  expect(after.slides.every((s) => (s.parts ?? 1) === 1)).toBe(true);
  expect(after.slides.map((s) => s.startLine)).toEqual(at.lines);
  return at.src;
};
const lines = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i + 1)).join("\n");

describe("writing the pages of a long slide as slides", () => {
  it("shows the same as before", () => {
    const md = (dir: string) => readdirSync(dir).filter((f) => f.endsWith(".md")).map((f) => join(dir, f));
    for (const f of [...md("."), ...md("docs")]) same(readFileSync(f, "utf8"));
  });
  it("cuts lists, tables, terminals and code between rows", () => {
    same(`# List\n${lines(40, (i) => `- item ${i}`)}\n\nAfter`);
    same(`# Numbers\n\n${lines(40, (i) => `${i}. item`)}`);
    expect(same(`# Table\n| a | b |\n|---|:-:|\n${lines(40, (i) => `| ${i} | x |`)}\n`).match(/\|---\|:-:\|/g)!.length).toBeGreaterThan(1);
    same(`# No rule\n| a | b |\n${lines(40, (i) => `| ${i} | x |`)}\n`);
    same(`# Terminal\n:::terminal\n${lines(50, (i) => (i % 9 ? `$ run ${i}` : `\n$ run ${i}`))}\n:::\n\nAfter\n---\n# Next`);
    same(`# Code\n\`\`\`ts app.ts {2|30-31}\n${lines(60, (i) => (i === 7 ? "---" : `line ${i}`))}\n\`\`\`\n- after`);
  });
  it("repeats the title and the settings, and leaves notes with the first page", () => {
    const out = same(`---\ntitle: T\n---\n<!-- accent: red -->\n^ Kick\n# Long\nBody\n\n${lines(30, (i) => `- item ${i}`)}\n\nNote: say it\nslowly\n---\n# Last\n`);
    expect(out.match(/<!-- accent: red -->\n(\^ Kick\n)?# Long/g)!.length).toBe(show(out).slides.length - 1);
    expect(out).toMatch(/Note: say it\nslowly\n\n---\n/);
    expect(out.trimEnd().endsWith("# Last")).toBe(true);
  });
  it("keeps the highlighted lines of code where they were", () => {
    const deck = show(`# Code\n\`\`\`ts {30-31}\n${lines(60, (i) => `line ${i}`)}\n\`\`\``);
    const k = deck.slides.findIndex((s) => s.groups[0][0].code!.includes("line 30"));
    const b = show(all(`# Code\n\`\`\`ts {30-31}\n${lines(60, (i) => `line ${i}`)}\n\`\`\``).src).slides[k].groups[0][0];
    expect(b.hl!.map((n) => b.code![n - 1])).toEqual(["line 30", "line 31"]);
  });
});

describe("moving a page", () => {
  const src = `# A\n\n---\n# Long\n${lines(60, (i) => `- item ${i}`)}\n\n---\n# B\n`;
  const deck = show(src);
  const order = (text: string) => show(text).slides.map((s) => `${s.title}${s.groups[0][0]?.rows?.[0].slice(6) ?? ""}`);
  const was = order(src);
  it("puts every page where it was dropped", () => {
    expect(was.length).toBeGreaterThan(4);
    for (let a = 0; a < was.length; a++)
      for (let b = 0; b < was.length; b++) {
        const r = movePage(src, deck, a, b, show);
        if (a === b) {
          expect(r).toBeNull();
          continue;
        }
        const want = [...was];
        want.splice(b, 0, ...want.splice(a, 1));
        expect(order(r!.src)).toEqual(want);
        expect(r!.src.split("\n")[r!.line]).toMatch(/^# /);
      }
  });
  it("leaves a long slide whole when another only moves past it", () => {
    const r = movePage(src, deck, 0, was.length - 1, show)!;
    expect(r.separated).toBe(false);
    expect(r.src.match(/# Long/g)).toHaveLength(1);
  });
  it("gives a page a transition of its own", () => {
    const at = separatePages(authored(src, deck), deck, 2, show);
    const out = show(setDirective(at.src, { ...deck.slides[2], startLine: at.lines[2] }, "transition", "cube"));
    expect(out.slides.map((s) => s.dir.transition ?? "")).toEqual(was.map((_, i) => (i === 2 ? "cube" : "")));
  });
  it("knows each page as a thing of its own", () => {
    expect(slideUnits(deck, src).map((u) => u.count)).toEqual(was.map(() => 1));
    const moved = movePage(src, deck, 1, 0, show)!.src;
    expect(slideUnits(show(moved), moved).map((u) => u.text).sort()).toEqual(slideUnits(deck, src).map((u) => u.text).sort());
  });
});
