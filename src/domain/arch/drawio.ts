import type { Diagram } from "./index";
import { boxIcon, tileIcon, vendorColor, type TileIcon } from "./icon";
import { NAME, ROLE, TILE, type Rect } from "./layout";
import type { ArchGroup } from "./parse";

/** The colours a diagram is drawn with (see `ArchView`). */
export interface DrawioLook {
  mode: "dark" | "light";
  accent: string;
  fg: string;
  muted: string;
  background: string;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/\n/g, "&#10;");
const num = (v: number) => `${Math.round(v * 1000) / 1000}`;
const style = (o: Record<string, string | number>) => Object.entries(o).map(([k, v]) => `${k}=${typeof v === "number" ? num(v) : v};`).join("");
const LABEL = { html: 1, fontFamily: "Helvetica" };
const MONO = "font-family: Courier New, monospace;";

/** A data URL as draw.io writes it in a style, where `;` ends a value. */
const image = (url: string) => url.replace(";base64,", ",");

/** Where along `points` the middle of a label is closest: from -1 (start) to 1 (end), and that spot. */
function along(points: [number, number][], x: number, y: number) {
  const len = points.slice(1).map((p, k) => Math.hypot(p[0] - points[k][0], p[1] - points[k][1]));
  const total = len.reduce((a, b) => a + b, 0) || 1;
  let best = { at: 0, x: points[0][0], y: points[0][1], far: Infinity };
  let done = 0;
  len.forEach((l, k) => {
    const [a, b] = [points[k], points[k + 1]];
    const t = l ? Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / (l * l))) : 0;
    const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const far = Math.hypot(x - p[0], y - p[1]);
    if (far < best.far) best = { at: ((done + l * t) / total) * 2 - 1, x: p[0], y: p[1], far };
    done += l;
  });
  return best;
}

/**
 * The diagram as a draw.io file. Things are real shapes with their logo and name, boxes hold what is in
 * them, and arrows are connected: in draw.io everything can be moved and the arrows follow.
 * `picture` gives a logo or icon as a data URL.
 */
export function drawioFile(d: Diagram, name: string, look: DrawioLook, picture: (icon: TileIcon) => string | undefined): string {
  const quiet = look.mode === "dark" ? "#8b8b96" : "#71717a";
  // The names in the text could be anything, so cells are numbered.
  const cell = new Map<string, string>();
  d.groups.forEach((g, i) => cell.set(g.group.id, `box-${i + 1}`));
  d.nodes.forEach((n, i) => cell.set(n.node.id, `item-${i + 1}`));
  const parent = new Map<string, Rect & { cell: string }>();
  const within = (g: ArchGroup, r: Rect) => g.children.forEach((c) => parent.set(c.id, { ...r, cell: cell.get(g.id)! }));
  d.groups.forEach((g) => within(g.group, g));
  const place = new Map<string, Rect>();
  const out: string[] = [];
  const vertex = (id: string, value: string, css: string, r: Rect, inside: (Rect & { cell: string }) | undefined) =>
    out.push(`<mxCell id="${id}" value="${esc(value)}" style="${esc(css)}" vertex="1" parent="${inside?.cell ?? "1"}"><mxGeometry x="${num(r.x - (inside?.x ?? 0))}" y="${num(r.y - (inside?.y ?? 0))}" width="${num(r.w)}" height="${num(r.h)}" as="geometry"/></mxCell>`);

  // Boxes come from the outside in, so each is there before what it holds.
  for (const g of [...d.groups].sort((a, b) => a.depth - b.depth)) {
    const id = cell.get(g.group.id)!;
    const icon = boxIcon(g.group);
    const color = vendorColor(icon) ?? (g.depth === 0 ? look.accent : quiet);
    const src = icon && picture(icon);
    place.set(g.group.id, g);
    vertex(id, esc(g.group.name), style({
      ...LABEL, rounded: 1, absoluteArcSize: 1, arcSize: 28, whiteSpace: "wrap", container: 1, collapsible: 0, recursiveResize: 0, fillColor: color, fillOpacity: look.mode === "dark" ? 6 : 5, strokeColor: color, strokeOpacity: 55, strokeWidth: 1.5,
      align: "left", verticalAlign: "top", spacingLeft: src ? 42 : 8, spacingTop: 8, fontSize: 15, fontStyle: 1, fontColor: look.fg,
    }), g, parent.get(g.group.id));
    if (src) vertex(`${id}-logo`, "", style({ shape: "label", rounded: 1, absoluteArcSize: 1, arcSize: 12, fillColor: "#ffffff", strokeColor: look.mode === "dark" ? "none" : "#dddddd", imageAlign: "center", imageVerticalAlign: "middle", imageWidth: 18, imageHeight: 18, image: image(src) }), { x: g.x + 12, y: g.y + 10, w: 26, h: 26 }, { ...g, cell: id });
  }
  for (const n of d.nodes) {
    const src = picture(tileIcon(n.node));
    const tile = { x: n.cx - TILE / 2, y: n.cy - TILE / 2, w: TILE, h: TILE };
    place.set(n.node.id, tile);
    const role = n.node.role ? `<br><span style="font-size: ${ROLE.size}px; ${MONO} color: ${look.muted};">${esc(n.node.role)}</span>` : "";
    vertex(cell.get(n.node.id)!, `<b>${n.lines.map(esc).join("<br>")}</b>${role}`, style({
      ...LABEL, shape: "label", rounded: 1, absoluteArcSize: 1, arcSize: 30, fillColor: "#ffffff", strokeColor: look.mode === "dark" ? "none" : "#dddddd", verticalLabelPosition: "bottom", labelPosition: "center", verticalAlign: "top", align: "center", spacingTop: 2,
      fontSize: NAME.size, fontColor: look.fg, imageAlign: "center", imageVerticalAlign: "middle", imageWidth: 40, imageHeight: 40, ...(src ? { image: image(src) } : {}),
    }), tile, parent.get(n.node.id));
  }
  d.routes.forEach((r, i) => {
    const [a, b] = [place.get(r.from), place.get(r.to)];
    if (!a || !b) return;
    const [first, last] = [r.points[0], r.points[r.points.length - 1]];
    const main = r.kind === "main";
    const css = style({
      ...LABEL, edgeStyle: "orthogonalEdgeStyle", rounded: 1, arcSize: 20, strokeColor: main ? look.accent : quiet, strokeWidth: main ? 2.4 : 1.8, endArrow: "block", endFill: 1, endSize: 5,
      ...(r.both ? { startArrow: "block", startFill: 1, startSize: 5 } : { startArrow: "none" }), ...(r.kind === "dashed" ? { dashed: 1, dashPattern: "4 3" } : {}),
      // Arrows start and end where they do in the diagram, also under a name.
      exitX: (first[0] - a.x) / a.w, exitY: (first[1] - a.y) / a.h, exitDx: 0, exitDy: 0, exitPerimeter: 0,
      entryX: (last[0] - b.x) / b.w, entryY: (last[1] - b.y) / b.h, entryDx: 0, entryDy: 0, entryPerimeter: 0,
    });
    const bends = r.points.slice(1, -1).map(([x, y]) => `<mxPoint x="${num(x)}" y="${num(y)}"/>`).join("");
    out.push(`<mxCell id="arrow-${i + 1}" style="${esc(css)}" edge="1" parent="1" source="${cell.get(r.from)}" target="${cell.get(r.to)}"><mxGeometry relative="1" as="geometry">${bends && `<Array as="points">${bends}</Array>`}</mxGeometry></mxCell>`);
    if (!r.label) return;
    const [x, y] = [r.label.x + r.label.w / 2, r.label.y + r.label.h / 2];
    const p = along(r.points, x, y);
    const text = style({ html: 1, edgeLabel: "", align: "center", verticalAlign: "middle", resizable: 0, labelBackgroundColor: "none", fontFamily: "Courier New", fontSize: ROLE.size, fontColor: main ? look.accent : look.muted }).replace("edgeLabel=;", "edgeLabel;");
    out.push(`<mxCell id="arrow-${i + 1}-text" value="${esc(esc(r.label.text))}" style="${esc(text)}" vertex="1" connectable="0" parent="arrow-${i + 1}"><mxGeometry x="${num(p.at)}" y="0" relative="1" as="geometry"><mxPoint x="${num(x - p.x)}" y="${num(y - p.y)}" as="offset"/></mxGeometry></mxCell>`);
  });
  const model = `<mxGraphModel grid="1" gridSize="8" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="0" pageWidth="${Math.ceil(d.w)}" pageHeight="${Math.ceil(d.h)}" background="${look.background}" math="0" shadow="0"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${out.join("")}</root></mxGraphModel>`;
  return `<mxfile host="md2slides"><diagram id="diagram" name="${esc(name)}">${model}</diagram></mxfile>\n`;
}
