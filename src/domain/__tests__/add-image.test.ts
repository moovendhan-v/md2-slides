import { describe, expect, it } from "vitest";
import type { Deck, Slide } from "@/engine/types";
import { assetName, freePath } from "@/lib/image-file";
import { addImageToSlide, imageSize } from "../source/directives";

/** Just what the function reads of a parsed deck. */
const deck = (...slides: Partial<Slide>[]) => ({ slides: slides.map((s) => ({ layout: "", dir: {}, ...s })) }) as unknown as Deck;

const images = (...refs: string[]) => refs.map((ref) => ({ ref, size: "" }));

describe("adding images to a slide", () => {
  const src = "# One\n- a\n\n---\n# Two\ntext\nNote: say hi\n";
  const d = deck({ startLine: 0 }, { startLine: 4 });
  it("goes below the slide's content", () => expect(addImageToSlide(src, d, 0, images("./a.png", "./b.png"))).toBe("# One\n- a\n\n![](./a.png)\n![](./b.png)\n\n---\n# Two\ntext\nNote: say hi\n"));
  it("stays above the notes", () => expect(addImageToSlide(src, d, 1, images("./a.png"))).toBe("# One\n- a\n\n---\n# Two\ntext\n\n![](./a.png)\n\nNote: say hi\n"));
  it("fills a layout's empty picture first", () => {
    const s = "<!-- layout: image-right; image:  -->\n# One\n";
    const two = addImageToSlide(s, deck({ startLine: 0, layout: "image-right" }), 0, images("./a.png", "./b.png"));
    expect(two).toBe("<!-- layout: image-right; image: ./a.png -->\n# One\n\n![](./b.png)\n");
    expect(addImageToSlide(s, deck({ startLine: 0, layout: "image-right", dir: { image: "x.png" } }), 0, images("./a.png"))).toContain("# One\n\n![](./a.png)");
  });
});

describe("names of added images", () => {
  const now = new Date(2025, 2, 7, 9, 5, 3);
  it("keep the file's own, made safe for paths", () => expect(assetName({ name: "Büro (Köln) #2.PNG" }, now)).toMatch(/^[a-z0-9-]+-2$/));
  it("are the time for pasted ones", () => {
    expect(assetName({ name: "image.png" }, now)).toBe("pasted-2025-03-07-090503");
    expect(assetName({ name: "日本.png" }, now)).toBe("pasted-2025-03-07-090503");
  });
  it("never replace another image", () => expect(freePath("assets/a", "png", (p) => ["assets/a.png", "assets/a-2.png"].includes(p))).toBe("assets/a-3.png"));
});

describe("size of added images", () => {
  it("keeps their shape and leaves room for a title", () => {
    expect(imageSize(2880, 1800)).toBe("{ar=8:5 w=55}");
    expect(imageSize(800, 1600)).toBe("{ar=1:2 w=15}");
    expect(imageSize(3000, 500)).toBe("{ar=6:1}");
    expect(imageSize(1600, 900, 2)).toBe("{ar=16:9}");
    expect(imageSize(0, 0)).toBe("");
  });
});
