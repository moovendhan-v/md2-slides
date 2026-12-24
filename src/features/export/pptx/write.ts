import type PptxGenJS from "pptxgenjs";
import type { Box, Run, SceneObject } from "./scene";

type Slide = ReturnType<PptxGenJS["addSlide"]>;

/** Points per CSS pixel at the size slides are captured (96 px = 1 in = 72 pt). */
const PT = 72;

const textProps = (r: Run, pt: number) => ({
  color: r.color,
  fontFace: r.font,
  fontSize: Math.max(1, Math.round(r.size * pt * 10) / 10),
  bold: r.bold,
  italic: r.italic,
  ...(r.underline ? { underline: { style: "sng" as const } } : {}),
  ...(r.strike ? { strike: "sngStrike" as const } : {}),
  ...(Math.abs(r.spacing) > 0.05 ? { charSpacing: Math.round(r.spacing * pt * 10) / 10 } : {}),
  ...(r.highlight ? { highlight: r.highlight } : {}),
});

/**
 * Draw a slide's objects. `scale` is inches per CSS pixel; `picture` returns the image for a
 * picture's box (null to leave it out).
 */
export function writeScene(slide: Slide, scene: SceneObject[], scale: number, picture: (box: Box) => string | null) {
  const pt = scale * PT;
  const at = (b: Box) => ({ x: b.x * scale, y: b.y * scale, w: b.w * scale, h: b.h * scale });
  const alpha = (a: number) => Math.round((1 - a) * 100);
  for (const o of scene) {
    if (o.kind === "shape") {
      const short = Math.min(o.box.w, o.box.h);
      const circle = Math.abs(o.box.w - o.box.h) < 1 && o.radius >= short / 2 - 0.5;
      slide.addShape(circle ? "ellipse" : o.radius > 0.5 ? "roundRect" : "rect", {
        ...at(o.box),
        ...(o.radius > 0.5 && !circle ? { rectRadius: Math.min(o.radius, short / 2) * scale } : {}),
        fill: o.fill ? { color: o.fill.color, transparency: alpha(o.fill.alpha) } : { type: "none" },
        ...(o.line ? { line: { color: o.line.color, transparency: alpha(o.line.alpha), width: Math.max(0.25, o.line.width * pt) } } : {}),
      });
    } else if (o.kind === "arrow") {
      const [xs, ys] = [o.points.map((p) => p[0]), o.points.map((p) => p[1])];
      const [x, y] = [Math.min(...xs), Math.min(...ys)];
      const line = { color: o.color, width: Math.max(0.5, o.width * pt), endArrowType: "triangle" as const, ...(o.both ? { beginArrowType: "triangle" as const } : {}), ...(o.dashed ? { dashType: "dash" as const } : {}) };
      // One shape per arrow, so it can be recoloured or removed as a whole.
      slide.addShape("custGeom" as Parameters<Slide["addShape"]>[0], {
        x: x * scale, y: y * scale, w: Math.max(0.001, (Math.max(...xs) - x) * scale), h: Math.max(0.001, (Math.max(...ys) - y) * scale),
        points: o.points.map((p, i) => ({ x: (p[0] - x) * scale, y: (p[1] - y) * scale, ...(i ? {} : { moveTo: true }) })),
        line,
      });
    } else if (o.kind === "picture") {
      const data = picture(o.box);
      if (data) slide.addImage({ data, ...at(o.box) });
    } else if (o.kind === "table") {
      const border = o.rule ? { type: "solid" as const, color: o.rule, pt: 0.75 } : { type: "none" as const };
      const none = { type: "none" as const };
      slide.addTable(
        o.rows.map((r, k) => {
          const last = k === o.rows.length - 1;
          return r.cells.map((c) => ({
            text: c.runs.length ? c.runs.map((x) => ({ text: x.text, options: textProps(x, pt) })) : "",
            options: {
              align: c.align, valign: "middle" as const,
              margin: [o.pad[1], o.pad[0], o.pad[1], o.pad[0]].map((v) => v * scale) as [number, number, number, number],
              border: [none, none, last ? none : border, none] as [typeof none, typeof none, typeof none, typeof none],
              ...(c.fill ? { fill: { color: c.fill } } : {}),
            },
          }));
        }) as Parameters<Slide["addTable"]>[0],
        { x: o.box.x * scale, y: o.box.y * scale, w: o.box.w * scale, colW: o.cols.map((c) => c * scale), rowH: o.rows.map((r) => r.height * scale) },
      );
    } else {
      const runs = o.paragraphs.flatMap((p, i) => {
        const end = i < o.paragraphs.length - 1;
        // An empty line keeps the size of its neighbours.
        if (!p.length) return [{ text: "", options: { fontSize: (o.paragraphs.find((x) => x.length)?.[0].size ?? 16) * pt, breakLine: end } }];
        return p.map((r, k) => ({ text: r.text, options: { ...textProps(r, pt), breakLine: end && k === p.length - 1 } }));
      });
      slide.addText(runs, {
        ...at(o.box),
        margin: 0,
        align: o.align,
        valign: o.leading ? "top" : "middle",
        wrap: o.wrap,
        fit: "none",
        ...(o.leading ? { lineSpacing: Math.round(o.leading * pt * 10) / 10 } : {}),
      });
    }
  }
}
