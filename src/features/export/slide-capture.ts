import { logosSettled } from "@/components/slide/arch-logos";
import { useUi } from "@/stores/ui";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Capture resolution: the print root is 1280px wide, so 2× gives 2560px slides (sharp on 4K screens). */
const SCALE = 2;
export const CAPTURE_SCALE = SCALE;

/** Resolves once fonts, images and custom-layout iframes in the print root have loaded (or after `timeout`). */
async function printRootReady(timeout = 5000) {
  await wait(100); // let React mount the print root
  await Promise.race([logosSettled(), wait(timeout)]);
  const root = document.querySelector("[data-print-root]");
  const loaded = (el: HTMLImageElement | HTMLIFrameElement) =>
    new Promise<void>((resolve) => {
      if (el instanceof HTMLImageElement && el.complete) return resolve();
      el.addEventListener("load", () => resolve(), { once: true });
      el.addEventListener("error", () => resolve(), { once: true });
    });
  const media = root ? [...root.querySelectorAll<HTMLImageElement | HTMLIFrameElement>("img, iframe")] : [];
  await Promise.race([Promise.all([document.fonts.ready, ...media.map(loaded)]), wait(timeout)]);
  await wait(400); // custom layouts style themselves with Tailwind after their iframe loads
  return root;
}

/** Ask a custom layout's sandboxed iframe for its rendered HTML (see `customDocument`). */
function frameHtml(frame: HTMLIFrameElement, timeout = 10_000): Promise<string | null> {
  const win = frame.contentWindow;
  if (!win) return Promise.resolve(null);
  const id = Math.random().toString(36).slice(2);
  return new Promise((resolve) => {
    const done = (html: string | null) => {
      clearTimeout(timer);
      window.removeEventListener("message", onMessage);
      resolve(html);
    };
    const onMessage = (e: MessageEvent) => {
      const m = e.data as { type?: string; id?: string; html?: string } | null;
      if (e.source === win && m?.type === "m2s-captured" && m.id === id) done(m.html ?? null);
    };
    const timer = setTimeout(() => done(null), timeout);
    window.addEventListener("message", onMessage);
    win.postMessage({ type: "m2s-capture", id }, "*");
  });
}

/** modern-screenshot's browser build, loaded into the capture iframe so it runs in that document's realm. */
const SCREENSHOT_JS = {
  src: "https://cdn.jsdelivr.net/npm/modern-screenshot@4.7.0/dist/index.js",
  integrity: "sha384-5Ua3TI0kiMYH8QdNy+vc5IWS3MTa2DzQEm/uKFDQ+/biJctek9hiSP6moIm2PVog",
};

/** Drop everything in layout HTML that could run code: scripts, embeds, event handlers, `javascript:` URLs. */
function inert(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("script, iframe, frame, object, embed, base, meta[http-equiv], noscript").forEach((n) => n.remove());
  for (const el of doc.querySelectorAll("*")) {
    for (const a of [...el.attributes]) {
      if (/^on/i.test(a.name) || /^\s*(javascript|data:text\/html)/i.test(a.value)) el.removeAttribute(a.name);
    }
  }
  return "<!doctype html>" + doc.documentElement.outerHTML;
}

type Shot = { domToCanvas: typeof import("modern-screenshot").domToCanvas };

/**
 * Open a custom layout's rendered HTML (Tailwind styles already generated) in a temporary iframe
 * with everything executable removed, and hand its slide element to `read`. The screenshot library
 * runs inside that iframe, since capturing another document's nodes from the page renders them wrongly.
 */
export async function withFrame<T>(frame: HTMLIFrameElement, width: number, height: number, read: (el: HTMLElement, shot: Shot["domToCanvas"]) => Promise<T>): Promise<T | null> {
  const html = await frameHtml(frame);
  if (!html) return null;
  const tmp = document.createElement("iframe");
  tmp.style.cssText = `position:fixed;left:-20000px;top:0;width:${width}px;height:${height}px;border:0`;
  tmp.srcdoc = inert(html);
  try {
    await new Promise((r) => {
      tmp.addEventListener("load", r, { once: true });
      document.body.appendChild(tmp);
    });
    const doc = tmp.contentDocument;
    const el = doc?.getElementById("slide");
    if (!doc || !el) return null;
    await new Promise((ok, no) => {
      const js = doc.createElement("script");
      Object.assign(js, SCREENSHOT_JS, { crossOrigin: "anonymous", onload: ok, onerror: no });
      doc.head.appendChild(js);
    });
    await Promise.race([doc.fonts.ready, wait(3000)]);
    const shot = (tmp.contentWindow as unknown as { modernScreenshot?: Shot }).modernScreenshot;
    return shot ? await read(el, shot.domToCanvas) : null;
  } catch {
    return null;
  } finally {
    tmp.remove();
  }
}

/** Copy a canvas out of an iframe before the iframe (and the canvas it owns) goes away. */
export function copyCanvas(from: HTMLCanvasElement): HTMLCanvasElement {
  const copy = document.createElement("canvas");
  copy.width = from.width;
  copy.height = from.height;
  copy.getContext("2d")?.drawImage(from, 0, 0);
  return copy;
}

/** Render a custom layout to a canvas. */
const frameCanvas = (frame: HTMLIFrameElement, width: number, height: number) =>
  withFrame(frame, width, height, async (el, shot) => copyCanvas(await shot(el, { scale: SCALE })));

/** Render one slide (the element with the slide's background) to a canvas. */
export async function slideCanvas(slide: HTMLElement): Promise<HTMLCanvasElement> {
  const { domToCanvas } = await import("modern-screenshot");
  const canvas = await domToCanvas(slide, {
    scale: SCALE,
    // The on-screen frame's rounded corners and hairline don't belong on a PDF page.
    style: { borderRadius: "0", boxShadow: "none" },
    filter: (n) => !(n instanceof HTMLIFrameElement),
  });
  const box = slide.getBoundingClientRect();
  const ctx = canvas.getContext("2d");
  for (const frame of slide.querySelectorAll("iframe")) {
    const r = frame.getBoundingClientRect();
    const img = await frameCanvas(frame, r.width, r.height);
    if (!img || !ctx) continue;
    ctx.drawImage(img, (r.left - box.left) * SCALE, (r.top - box.top) * SCALE, r.width * SCALE, r.height * SCALE);
  }
  return canvas;
}

/**
 * Lay out every slide of the active deck off screen and hand each slide's element to `each`,
 * one at a time.
 */
export async function eachSlide(each: (slide: HTMLElement, index: number, total: number) => Promise<void> | void): Promise<number> {
  useUi.getState().set({ printing: true });
  try {
    const root = await printRootReady();
    const slides = [...(root?.querySelectorAll<HTMLElement>("[data-pg]") ?? [])]
      .map((pg) => pg.querySelector<HTMLElement>("[data-slide-frame]"))
      .filter((el): el is HTMLElement => !!el);
    if (!slides.length) throw new Error("This deck has no slides");
    for (const [i, el] of slides.entries()) await each(el, i, slides.length);
    return slides.length;
  } finally {
    useUi.getState().set({ printing: false });
  }
}

/**
 * Render every slide of the active deck as it looks on screen, one canvas at a time (so a long
 * deck never holds all of them in memory), and hand each to `each`.
 */
export const captureSlides = (each: (canvas: HTMLCanvasElement, index: number, total: number) => Promise<void> | void) =>
  eachSlide(async (el, i, total) => each(await slideCanvas(el), i, total));
