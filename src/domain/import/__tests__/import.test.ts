import { readFileSync } from "node:fs";
import { join } from "node:path";
import JSZip from "jszip";
import { beforeAll, describe, expect, it } from "vitest";
import { readPptx, type Parts } from "../pptx";
import { inline, toMarkdown, type Written } from "../to-markdown";
import type { Presentation, SourceSlide, TextItem } from "../types";
import { all, at, parseXml } from "../xml";

const options = { name: "Deck", colors: true, hidden: false, image: (it: { media: string }) => (/\.emf$/.test(it.media) ? null : `../assets/${it.media.split("/").pop()}`) };

describe("xml", () => {
  it("reads elements, attributes, entities and CDATA", () => {
    const x = parseXml(`<?xml version="1.0"?><!-- <no/> --><a:r x='1 > 0' r:id="q&quot;&#x41;"><a:t> a &amp; b </a:t><e/><t><![CDATA[<c>]]></t></a:r>`);
    expect(at(x, "r")?.attrs).toEqual({ x: "1 > 0", "r:id": 'q"A' });
    expect(all(x, "t").map((t) => t.text)).toEqual([" a & b ", "<c>"]);
    expect(at(x, "r")?.children.map((c) => c.name)).toEqual(["t", "e", "t"]);
  });
});

/** Made in the standard Office template: inherited places and bullets, charts, a table, glued lines, notes. */
describe("a PowerPoint file", () => {
  let parts: Parts;
  let deck: Presentation;
  let out: Written;
  let slides: string[];
  beforeAll(async () => {
    const zip = await JSZip.loadAsync(readFileSync(join(__dirname, "office.pptx")));
    parts = Object.fromEntries(await Promise.all(Object.values(zip.files).filter((f) => /\.(xml|rels)$/.test(f.name)).map(async (f) => [f.name, await f.async("string")])));
    deck = readPptx(parts);
    out = toMarkdown(deck, options);
    slides = out.md.split("\n---\n").slice(1).map((s) => s.trim());
  });
  const slide = (title: string) => slides.find((s) => s.includes(`# ${title}`))!;

  it("starts with its title, colours and notes", () => {
    expect(out.md.startsWith("---\ntitle: Q3 business review\nmode: light\naccent: #4f81bd\n")).toBe(true);
    expect(slide("Q3 business review")).toBe("<!-- layout: center -->\n\n# Q3 business review\n\nAcme Ltd · October 2026\n\nNote: Welcome everyone.\nKeep it under 20 minutes.");
  });
  it("keeps the depth and the formatting of bullets", () => {
    expect(slide("What we did")).toContain("- Launched in three countries\n   - Germany and France first\n   - Spain in August\n- Hired 12 people\n   - Mostly support\n- Read the [full report](https://example.com/a%28b%29) and **tell us**");
  });
  it("sees two columns", () => {
    expect(slide("Before and after")).toBe("# Before and after\n\n- Manual reports\n- Two days a week\n\n|||\n\n- One dashboard\n- Ten minutes");
  });
  it("turns boxes into cards, numbers into stats and arrows into steps", () => {
    expect(slide("Three priorities")).toContain(":::cards cols=3\n- | Speed | Pages open in under a second\n");
    expect(slide("Numbers")).toContain(":::stats\n- 42% | Faster checkout\n- $3.1M | Revenue\n- 99.98% | Uptime\n:::");
    expect(slide("How it works")).toContain(":::flow style=pipeline\n- | Collect\n- | Check\n- | Publish\n- | Measure\n:::");
  });
  it("keeps tables and charts as data", () => {
    expect(slide("Sales by region")).toContain("| Region | Orders | Growth |\n|---|---|---|\n| Europe | 1.2M | +14% |\n| Asia | 1.4M | +9% |\n| a/b | – | x |");
    expect(slide("Revenue and costs")).toContain(":::csv style=column\nName,Revenue,Costs\nQ1,1.2,0.8\n");
    expect(slide("Where the money goes")).toContain(":::chart style=pie\n- People | 60%\n");
  });
  it("draws boxes joined by lines as a diagram", () => {
    expect(slide("The system")).toContain("```arch\nb1 = Browser\nb2 = API\nb3 = Database\nb4 = Queue\nb1 -> b2\nb2 -> b3\nb2 -> b4\n```");
  });
  it("places pictures, also behind a slide", () => {
    expect(slide("Our new office")).toMatch(/office\n\n- We moved in July\. There is room for 40 people\.\n\n\|\|\|\n\n!\[\]\(\.\.\/assets\/image1\.png\)\{ar=\d+:\d+ w=\d+\}/);
    expect(slide("Thank you")).toMatch(/^<!-- bg: \.\.\/assets\/image2\.jpg; color: #ffffff/);
  });
  it("keeps code, and text that looks like Markdown", () => {
    expect(slide("The fix")).toContain("```\ndef pay(cart):\n    total = sum(cart)\n    return total ** 2\n```");
    expect(slide("The fix")).toContain("> [!NOTE] call `pay_all_carts_now` and `x**2 + y**2` with $ {name}");
    expect(slide("The fix")).toContain("bg: #0b1120; color: #fafafa");
  });
  it("leaves hidden slides out until asked", () => {
    expect(out.md).not.toContain("Old plans");
    expect(toMarkdown(deck, { ...options, hidden: true }).slides).toHaveLength(out.slides.length + 1);
  });
  it("can leave the colours out", () => {
    expect(toMarkdown(deck, { ...options, colors: false }).md).not.toMatch(/accent:|bg:/);
  });
  it("says what a file is not", () => {
    expect(() => readPptx({ "word/document.xml": "<w:document/>" })).toThrow("not a PowerPoint");
    expect(() => readPptx({ "ppt/presentation.xml": "<p:presentation/>" })).toThrow("no slides");
  });
});

let id = 0;
const text = (t: string, x: number, y: number, w: number, h: number, more: Partial<TextItem> & { size?: number } = {}): TextItem => {
  const { size = 18, ...rest } = more;
  return { kind: "text", id: String(++id), box: { x, y, w, h }, boxed: false, shape: "rect", paras: t.split("\n").map((l) => ({ runs: [{ text: l }], level: 0, size })), ...rest };
};
const write = (items: SourceSlide["items"], more: Partial<SourceSlide> = {}) =>
  toMarkdown({ ratio: 16 / 9, slides: [{ hidden: false, layout: "", notes: "", lost: [], items, ...more }] }, { ...options, colors: false });
const body = (items: SourceSlide["items"]) => write(items).md.split("\n---\n")[1].trim();

describe("a slide without placeholders", () => {
  it("finds the title and the line above it", () => {
    expect(body([text("Second quarter", 6, 5, 30, 4, { size: 12 }), text("We grew", 6, 9, 60, 10, { size: 40 }), text("By a lot.", 6, 30, 60, 10)])).toBe("^ Second quarter\n\n# We grew\n\nBy a lot.");
  });
  it("joins a heading with the text in the box below", () => {
    const long = "This one is long enough to be a text and not a label of something else.";
    const three = [0, 1, 2].flatMap((i) => [text(`Part ${i}`, 5 + i * 31, 30, 28, 6), text(long, 5 + i * 31, 37, 28, 20)]);
    expect(body([text("Title", 5, 5, 60, 10, { size: 40 }), ...three])).toBe(`# Title\n\n:::cards cols=3\n- | Part 0 | ${long}\n- | Part 1 | ${long}\n- | Part 2 | ${long}\n:::`);
  });
  it("marks a card of double height", () => {
    const card = (t: string, x: number, y: number, h: number) => text(t, x, y, 42, h, { boxed: true });
    expect(body([card("Large", 5, 20, 66), card("One", 52, 20, 31), card("Two", 52, 55, 31)])).toBe(":::cards\n- | Large {h=2}\n- | One\n- | Two\n:::");
  });
  it("drops initials in circles, and page numbers", () => {
    expect(body([text("PN", 5, 30, 4, 7, { boxed: true, shape: "ellipse" }), text("Priya N. leads the team and answers questions", 10, 30, 40, 7, { size: 14 }), text("3 / 12", 90, 93, 6, 4, { size: 10 })])).toBe("Priya N. leads the team and answers questions");
  });
  it("never lets a text end the slide or start something else", () => {
    const md = body([text("Title", 5, 5, 60, 10, { size: 40 }), text("---\n# 1 in Europe\n> 50% of all\n- minus\n| bar", 5, 30, 60, 40)]);
    expect(md).toBe("# Title\n\n—\n\n**#** 1 in Europe\n\n**>** 50% of all\n\n– minus\n\n**|** bar");
  });
  it("puts pictures with their own text into columns", () => {
    const image = (n: number) => ({ kind: "image" as const, id: `p${n}`, box: { x: 5 + n * 48, y: 25, w: 40, h: 30 }, media: `ppt/media/${n}.png`, alt: "" });
    const said = "A text that says a good deal more about the picture than a caption would do.";
    const md = body([text("Title", 5, 5, 60, 10, { size: 40 }), image(0), image(1), text(`${said} One.`, 5, 60, 40, 15), text(`${said} Two.`, 53, 60, 40, 15)]);
    expect(md.split("|||").map((c) => [c.includes("![]"), c.includes("One."), c.includes("Two.")])).toEqual([[true, true, false], [true, false, true]]);
  });
  it("takes the only heading as the title, and names slides that hold nothing", () => {
    const shape = { kind: "shape" as const, id: "s", box: { x: 5, y: 5, w: 20, h: 20 }, boxed: true, shape: "custom" };
    const out = toMarkdown({ ratio: 1.33, slides: [[text("Our aim", 5, 30, 30, 6), text("To make slides that are quick to write and easy to change later.", 5, 38, 60, 12)], [shape]].map((items) => ({ hidden: false, layout: "", notes: "", lost: [], items, colors: ["#0d84a1", "#777777"] })), accent: "#4472c4" }, options);
    expect(out.md).toContain("\n---\n# Our aim\n\nTo make");
    expect(out.md).toContain("aspect: 4:3");
    expect(out.md).toContain("accent: #0d84a1");
    expect(out.empty).toEqual([2]);
  });
  it("says what it could not take", () => {
    const image = { kind: "image" as const, id: "p", box: { x: 10, y: 30, w: 50, h: 50 }, media: "ppt/media/a.emf", alt: "" };
    expect(write([text("Title", 5, 5, 60, 10), image], { lost: ["animations"] }).slides).toEqual([{ number: 1, notes: ["animations", "a picture in a format browsers can't show"] }]);
  });
});

describe("SmartArt", () => {
  it("becomes steps, or cards when there is more to say", () => {
    const pt = (n: number, t: string) => `<dgm:pt modelId="${n}"><dgm:t><a:p><a:r><a:t>${t}</a:t></a:r></a:p></dgm:t></dgm:pt>`;
    const cxn = (a: number, b: number, o: number) => `<dgm:cxn modelId="c${a}${b}" srcId="${a}" destId="${b}" srcOrd="${o}"/>`;
    const rel = (target: string, type: string, n: number) => `<Relationship Id="rId${n}" Type="http://x/${type}" Target="${target}"/>`;
    const deck = readPptx({
      "ppt/presentation.xml": `<p:presentation><p:sldSz cx="100" cy="50"/><p:sldIdLst><p:sldId r:id="rId1"/></p:sldIdLst></p:presentation>`,
      "ppt/_rels/presentation.xml.rels": `<Relationships>${rel("slides/slide1.xml", "slide", 1)}</Relationships>`,
      "ppt/slides/slide1.xml": `<p:sld><p:cSld><p:spTree><p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="4"/></p:nvGraphicFramePr><p:xfrm><a:off x="10" y="10"/><a:ext cx="80" cy="30"/></p:xfrm><a:graphic><a:graphicData uri="http://x/diagram"><dgm:relIds r:dm="rId1" r:lo="rId2"/></a:graphicData></a:graphic></p:graphicFrame></p:spTree></p:cSld></p:sld>`,
      "ppt/slides/_rels/slide1.xml.rels": `<Relationships>${rel("../diagrams/data1.xml", "diagramData", 1)}${rel("../diagrams/layout1.xml", "diagramLayout", 2)}</Relationships>`,
      "ppt/diagrams/data1.xml": `<dgm:dataModel><dgm:ptLst><dgm:pt modelId="0" type="doc"/>${pt(1, "Plan")}${pt(2, "Build &amp; test")}${pt(3, "Weekly")}</dgm:ptLst><dgm:cxnLst>${cxn(0, 2, 1)}${cxn(0, 1, 0)}${cxn(2, 3, 0)}</dgm:cxnLst></dgm:dataModel>`,
      "ppt/diagrams/layout1.xml": `<dgm:layoutDef uniqueId="urn:microsoft.com/office/officeart/2005/8/layout/process1"/>`,
    });
    expect(toMarkdown(deck, options).md).toContain(":::flow style=pipeline\n- | Plan\n- | Build & test | Weekly\n:::");
  });
});

describe("formatted text", () => {
  it("marks parts, not everything", () => {
    expect(inline([{ text: "All bold", bold: true }])).toBe("All bold");
    expect(inline([{ text: "Some " }, { text: "bold ", bold: true }, { text: "and more" }])).toBe("Some **bold** and more");
    expect(inline([{ text: "a" }, { text: "50% off", href: "https://x.test/50%off?q=a%20b" }])).toBe("a[50% off](https://x.test/50%25off?q=a%20b)");
  });
});
