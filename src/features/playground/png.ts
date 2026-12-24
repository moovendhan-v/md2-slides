import { saveBlob } from "@/features/export/save-blob";
import { diagramDeck } from "@/domain/source/diagram-deck";
import { logosSettled } from "@/components/slide/arch-logos";

const SCALE = 3;
const MARGIN = 32;

/** The diagram as a sharp picture on the app's dark background, with some room around it. */
export async function downloadPng(diagram: HTMLElement, name: string) {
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
  ctx.fillStyle = "#09090b";
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.drawImage(drawn, MARGIN * SCALE, MARGIN * SCALE);
  const blob = await new Promise<Blob | null>((done) => out.toBlob(done, "image/png"));
  if (!blob) throw new Error("the picture is too large");
  saveBlob(blob, `${diagramDeck(name, "").id}.png`);
}
