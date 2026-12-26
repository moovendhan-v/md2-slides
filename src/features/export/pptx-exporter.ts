import { notesText } from "@/domain/deck/speech";
import type PptxGenJS from "pptxgenjs";
import type { Exporter } from "./types";
import { CAPTURE_SCALE, copyCanvas, eachSlide, slideCanvas, withFrame } from "./slide-capture";
import { hex, over, parseColor, type Rgba } from "./pptx/css";
import { readScene, type Box, type SceneObject } from "./pptx/scene";
import { writeScene } from "./pptx/write";

/** Slide height in inches (PowerPoint's default); width follows the deck's aspect ratio. */
const SLIDE_H = 7.5;

type Shot = typeof import("modern-screenshot").domToCanvas;
type Slide = ReturnType<PptxGenJS["addSlide"]>;

/**
 * Shows only what the reader turned into pictures: `full` elements with their contents, and `own`
 * elements without theirs. One capture of the slide then holds every picture, on transparency.
 */
const LAYER_CSS = `
[data-m2s-layer] { background: none !important; box-shadow: none !important; }
[data-m2s-layer], [data-m2s-layer] * { visibility: hidden !important; }
[data-m2s-layer] [data-m2s-pic="own"], [data-m2s-layer] [data-m2s-pic="full"], [data-m2s-layer] [data-m2s-pic="full"] * { visibility: visible !important; }`;

/** The scene's pictures as images, cut from one capture of `slide`. */
async function pictureLayer(slide: HTMLElement, scene: SceneObject[], shot: Shot): Promise<HTMLCanvasElement | null> {
  const pics = scene.filter((o) => o.kind === "picture");
  if (!pics.length) return null;
  const doc = slide.ownerDocument;
  const style = doc.createElement("style");
  style.textContent = LAYER_CSS;
  doc.head.appendChild(style);
  slide.setAttribute("data-m2s-layer", "");
  for (const p of pics) p.el.setAttribute("data-m2s-pic", p.mode);
  try {
    return copyCanvas(await shot(slide, { scale: CAPTURE_SCALE, filter: (n) => n.nodeName !== "IFRAME" }));
  } finally {
    for (const p of pics) p.el.removeAttribute("data-m2s-pic");
    slide.removeAttribute("data-m2s-layer");
    style.remove();
  }
}

function cut(layer: HTMLCanvasElement | null, origin: Box, box: Box): string | null {
  if (!layer) return null;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(box.w * CAPTURE_SCALE));
  canvas.height = Math.max(1, Math.round(box.h * CAPTURE_SCALE));
  canvas.getContext("2d")?.drawImage(layer, -(box.x - origin.x) * CAPTURE_SCALE, -(box.y - origin.y) * CAPTURE_SCALE);
  return canvas.toDataURL("image/png");
}

/** Capture only the slide's own background (gradients, patterns, photos). */
async function backgroundImage(slide: HTMLElement, shot: Shot): Promise<string> {
  const canvas = await shot(slide, { scale: CAPTURE_SCALE, style: { borderRadius: "0", boxShadow: "none" }, filter: (n) => n === slide || n.nodeType !== 1 || !slide.contains(n) });
  return canvas.toDataURL("image/png");
}

/** The colour text sits on: the slide's background colour, or the first colour of its gradient. */
function baseColor(slide: Element): Rgba {
  const s = slide.ownerDocument.defaultView!.getComputedStyle(slide);
  const black = { r: 0, g: 0, b: 0, a: 1 };
  const solid = parseColor(s.backgroundColor);
  if (solid) return over(solid, black);
  const stop = parseColor(s.backgroundImage.match(/rgba?\([^)]*\)/)?.[0] ?? "");
  return stop ? over(stop, black) : black;
}

/** One slide, 16:9, from any element drawn like a slide. Everything on it can be edited in PowerPoint. */
export async function elementToPptx(el: HTMLElement, title: string): Promise<Blob> {
  const { default: PptxGenJS } = await import("pptxgenjs");
  const pptx = new PptxGenJS();
  pptx.title = title;
  pptx.layout = "LAYOUT_WIDE";
  await editableSlide(pptx.addSlide(), el, SLIDE_H / el.getBoundingClientRect().height);
  return (await pptx.write({ outputType: "blob" })) as Blob;
}

/** Rebuild one slide from PowerPoint text boxes, shapes, tables and pictures. */
async function editableSlide(out: Slide, el: HTMLElement, scale: number) {
  const { domToCanvas } = await import("modern-screenshot");
  const base = baseColor(el);
  const frame = el.getBoundingClientRect();
  const origin = { x: 0, y: 0, w: frame.width, h: frame.height };
  if (getComputedStyle(el).backgroundImage === "none") out.background = { color: hex(base) };
  else out.background = { data: await backgroundImage(el, domToCanvas) };

  // Custom layouts live in an iframe of their own; they are read the same way.
  // They come first: the footer, logo and slide number are drawn over them.
  for (const f of el.querySelectorAll("iframe")) {
    const r = f.getBoundingClientRect();
    const at = { x: r.left - frame.left, y: r.top - frame.top, w: r.width, h: r.height };
    const done = await withFrame(f, r.width, r.height, async (root, shot) => {
      const body = root.ownerDocument.defaultView!.getComputedStyle(root.ownerDocument.body);
      const on = parseColor(body.backgroundColor);
      const inner = readScene(root, on ? over(on, base) : base, at);
      const pics = await pictureLayer(root, inner, shot);
      if (on) out.addShape("rect", { x: at.x * scale, y: at.y * scale, w: at.w * scale, h: at.h * scale, fill: { color: hex(over(on, base)) } });
      writeScene(out, inner, scale, (box) => cut(pics, at, box));
      return true;
    });
    // The layout could not be read: keep the slide complete, as a picture.
    if (!done) return void out.addImage({ data: (await slideCanvas(el)).toDataURL("image/png"), x: 0, y: 0, w: frame.width * scale, h: frame.height * scale });
  }

  const scene = readScene(el, base);
  const layer = await pictureLayer(el, scene, domToCanvas);
  writeScene(out, scene, scale, (box) => cut(layer, origin, box));
}

/**
 * A PowerPoint file. By default its text, shapes and tables can be edited in PowerPoint, Keynote
 * and Google Slides, with pictures only for what those can't express. With `editable` off, each
 * slide is one full-bleed, lossless 2560px image that looks exactly like the deck.
 */
export const pptxExporter: Exporter = {
  id: "pptx",
  label: "PowerPoint",
  icon: "presentation-chart",
  description: "A .pptx file for PowerPoint, Keynote or Google Slides. Icons, images and diagrams are added as pictures.",
  uses: ["editable", "notes"],
  async run({ deck, options, name }) {
    const { default: PptxGenJS } = await import("pptxgenjs");
    const pptx = new PptxGenJS();
    pptx.title = deck.deck.meta.title || name;
    let width = 0;
    await eachSlide(async (el, i) => {
      const box = el.getBoundingClientRect();
      if (!width) {
        width = Math.round(((SLIDE_H * box.width) / box.height) * 1000) / 1000;
        pptx.defineLayout({ name: "deck", width, height: SLIDE_H });
        pptx.layout = "deck";
      }
      const slide = pptx.addSlide();
      if (options.editable) await editableSlide(slide, el, SLIDE_H / box.height);
      else slide.addImage({ data: (await slideCanvas(el)).toDataURL("image/png"), x: 0, y: 0, w: width, h: SLIDE_H });
      const notes = notesText(deck.deck.slides[i]?.notes ?? "");
      if (options.notes && notes) slide.addNotes(notes);
    });
    const blob = (await pptx.write({ outputType: "blob" })) as Blob;
    return { blob, filename: `${name}.pptx` };
  },
};
