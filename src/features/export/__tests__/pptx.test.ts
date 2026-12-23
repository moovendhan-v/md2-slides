import { describe, expect, it } from "vitest";
import PptxGenJS from "pptxgenjs";
import { fontName, hardShadows, hex, over, parseColor, transformText } from "../pptx/css";
import type { Run, SceneObject } from "../pptx/scene";
import { writeScene } from "../pptx/write";

describe("CSS values for PowerPoint", () => {
  it("reads computed colours", () => {
    expect(parseColor("rgb(96, 165, 250)")).toEqual({ r: 96, g: 165, b: 250, a: 1 });
    expect(parseColor("rgba(255, 255, 255, 0.1)")?.a).toBe(0.1);
    expect(hex(parseColor("color(srgb 1 0 0.5)")!)).toBe("FF0080");
    expect(parseColor("rgba(0, 0, 0, 0)")).toBeNull();
    expect(parseColor("transparent")).toBeNull();
  });
  it("flattens translucent colours onto what is behind them", () => {
    expect(hex(over({ r: 255, g: 255, b: 255, a: 0.5 }, { r: 0, g: 0, b: 0, a: 1 }))).toBe("808080");
  });
  it("keeps outlines and rules, not soft shadows", () => {
    const css = "rgba(255, 255, 255, 0.14) 0px 0px 0px 1px inset, rgba(0, 0, 0, 0.12) 0px 12px 38px 0px, rgb(9, 9, 11) 0px 0px 0px 4px, rgb(1, 2, 3) 0px -1px 0px 0px inset, rgb(0, 0, 0) 0px 0px 0px 0px";
    expect(hardShadows(css).map((s) => [s.inset, s.x, s.y, s.spread])).toEqual([[true, 0, 0, 1], [false, 0, 0, 4], [true, 0, -1, 0]]);
  });
  it("names one font, and a fixed-width one for code", () => {
    expect(fontName('"Space Grotesk", sans-serif')).toBe("Space Grotesk");
    expect(fontName('"Geist Mono", monospace')).toBe("Courier New");
    expect(fontName("sans-serif")).toBe("Arial");
  });
  it("applies text-transform", () => {
    expect(transformText("q3 review", "uppercase")).toBe("Q3 REVIEW");
    expect(transformText("two words", "capitalize")).toBe("Two Words");
  });
});

describe("PowerPoint file", () => {
  const run = (text: string): Run => ({ text, color: "FFFFFF", font: "Geist", size: 32, bold: true, italic: false, underline: false, strike: false, spacing: 0 });
  const box = { x: 96, y: 96, w: 192, h: 96 };

  it("holds real text, shapes and tables", async () => {
    const pptx = new PptxGenJS();
    const scene: SceneObject[] = [
      { kind: "shape", box, fill: { color: "112233", alpha: 0.5 }, radius: 8 },
      { kind: "text", box, paragraphs: [[run("Hello & <world>")], [run("Second")]], align: "left", leading: 0, wrap: false },
      { kind: "table", box, cols: [96, 96], rows: [{ height: 40, cells: [{ runs: [run("Region")], align: "left" }, { runs: [], align: "left" }] }], pad: [8, 4], rule: "333333" },
      { kind: "picture", box, mode: "full", el: null as unknown as Element },
    ];
    let pictures = 0;
    writeScene(pptx.addSlide(), scene, 1 / 96, () => (pictures++, null));
    const { default: JSZip } = await import("jszip");
    const zip = await JSZip.loadAsync((await pptx.write({ outputType: "uint8array" })) as Uint8Array);
    const xml = await zip.file("ppt/slides/slide1.xml")!.async("string");
    expect(xml).toContain("Hello &amp; &lt;world&gt;");
    expect(xml).toContain("Second");
    expect(xml).toMatch(/<a:tbl>[\s\S]*Region/);
    expect(xml).toContain('prst="roundRect"');
    // 96 px is one inch (914400 EMU); 32 px is 24 pt.
    expect(xml).toContain('<a:off x="914400" y="914400"/>');
    expect(xml).toContain('sz="2400"');
    expect(pictures).toBe(1);
  });
});
