import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { loadLogos, logosSettled, logoSvg } from "@/components/slide/arch-logos";
import { diagramLook } from "@/components/editor/diagram-editor";
import { ArchView } from "@/components/slide/blocks/arch-block";
import { archDiagram } from "@/domain/arch";
import { drawioFile } from "@/domain/arch/drawio";
import { boxIcon, tileIcon, type TileIcon } from "@/domain/arch/icon";
import { diagramDeck } from "@/domain/source/diagram-deck";
import { saveBlob } from "@/features/export/save-blob";
import type { Diagram } from "./draft";

/** What a diagram from the playground is drawn on. */
const paper = (dark: boolean) => (dark ? "#09090b" : "#ffffff");
const fileName = (d: Diagram, ext: string) => `${diagramDeck(d.name, "").id}.${ext}`;

const SCALE = 3;
const MARGIN = 32;

/** The diagram as a sharp picture, with some room around it. */
export async function diagramPng(diagram: HTMLElement, dark: boolean): Promise<Blob> {
  const { domToCanvas } = await import("modern-screenshot");
  await Promise.all([logosSettled(), document.fonts.ready]);
  // Whole pixels, or the last line of a box is cut.
  const { width, height } = diagram.getBoundingClientRect();
  const drawn = await domToCanvas(diagram, { scale: SCALE, width: Math.ceil(width) + 1, height: Math.ceil(height) + 1, style: { margin: "0" } });
  const out = document.createElement("canvas");
  out.width = drawn.width + 2 * MARGIN * SCALE;
  out.height = drawn.height + 2 * MARGIN * SCALE;
  const ctx = out.getContext("2d");
  if (!ctx) throw new Error("no canvas in this browser");
  ctx.fillStyle = paper(dark);
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.drawImage(drawn, MARGIN * SCALE, MARGIN * SCALE);
  const blob = await new Promise<Blob | null>((done) => out.toBlob(done, "image/png"));
  if (!blob) throw new Error("the picture is too large");
  return blob;
}

export const savePng = async (d: Diagram, diagram: HTMLElement, dark: boolean) => saveBlob(await diagramPng(diagram, dark), fileName(d, "png"));

const SLIDE = { w: 1280, h: 720, pad: 56, head: 64 };

/** One PowerPoint slide with the name and the diagram: real shapes, texts and arrows. */
export async function savePptx(d: Diagram, dark: boolean) {
  const { elementToPptx } = await import("@/features/export/pptx-exporter");
  const look = diagramLook(dark);
  const title = d.name.trim();
  const room = SLIDE.h - 2 * SLIDE.pad - (title ? SLIDE.head : 0);
  const host = document.createElement("div");
  host.style.cssText = `position:fixed;left:-20000px;top:0;width:${SLIDE.w}px;height:${SLIDE.h}px`;
  host.setAttribute("aria-hidden", "true");
  document.body.appendChild(host);
  const root = createRoot(host);
  try {
    await loadLogos();
    flushSync(() =>
      root.render(
        <div style={{ position: "relative", boxSizing: "border-box", width: SLIDE.w, height: SLIDE.h, padding: SLIDE.pad, display: "flex", flexDirection: "column", background: paper(dark), color: look.fg, fontFamily: "Geist, system-ui, sans-serif", overflow: "hidden" }}>
          {title && <div style={{ height: SLIDE.head, flexShrink: 0, fontSize: 34, lineHeight: 1.2, fontWeight: 700, whiteSpace: "nowrap" }}>{title}</div>}
          <div style={{ flex: 1, display: "flex", alignItems: "center" }}>
            <ArchView code={d.code} look={look} size={(h) => `${Math.min(15, (room / Math.max(1, h)) * 10)}px`} />
          </div>
        </div>,
      ),
    );
    await Promise.all([document.fonts.ready, ...[...host.querySelectorAll("img")].map((i) => i.decode().catch(() => {}))]);
    saveBlob(await elementToPptx(host.firstElementChild as HTMLElement, diagramDeck(d.name, "").name), fileName(d, "pptx"));
  } finally {
    root.unmount();
    host.remove();
  }
}

/** An icon of the icon font as a picture: other programs don't have the font. */
function glyph(name: string): string | undefined {
  const el = document.createElement("i");
  el.className = `ph ph-${name.replace(/^ph-/, "")}`;
  el.style.cssText = "position:fixed;left:-999px;top:0";
  document.body.appendChild(el);
  const css = getComputedStyle(el, "::before");
  const [char, font] = [css.content.replace(/^["']|["']$/g, ""), css.fontFamily];
  el.remove();
  if (!char || char === "none" || char === "normal") return undefined;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 160;
  const ctx = canvas.getContext("2d");
  if (!ctx) return undefined;
  ctx.font = `160px ${font}`;
  ctx.fillStyle = "#27272a";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(char, 80, 80);
  return canvas.toDataURL("image/png");
}

const base64 = (s: string) => btoa(Array.from(new TextEncoder().encode(s), (b) => String.fromCharCode(b)).join(""));

/** A draw.io file in which everything can be moved, with the arrows attached. */
export async function saveDrawio(d: Diagram, dark: boolean) {
  const diagram = archDiagram(d.code.split("\n"));
  const icons = [...diagram.nodes.map((n) => tileIcon(n.node)), ...diagram.groups.map((g) => boxIcon(g.group))].filter((i): i is TileIcon => !!i);
  const logos = icons.some((i) => "logo" in i) ? await loadLogos().then(() => logoSvg) : () => undefined;
  if (icons.some((i) => "icon" in i)) await document.fonts.load("40px Phosphor");
  const made = new Map<string, string | undefined>();
  const picture = (i: TileIcon) => {
    const key = "logo" in i ? `logo ${i.logo}` : `icon ${i.icon}`;
    if (!made.has(key)) {
      const svg = "logo" in i ? logos(i.logo) : undefined;
      made.set(key, "icon" in i ? glyph(i.icon) : svg && `data:image/svg+xml;base64,${base64(svg)}`);
    }
    return made.get(key);
  };
  const xml = drawioFile(diagram, diagramDeck(d.name, "").name, { ...diagramLook(dark), background: paper(dark) }, picture);
  saveBlob(new Blob([xml], { type: "application/vnd.jgraph.mxfile" }), fileName(d, "drawio"));
}
