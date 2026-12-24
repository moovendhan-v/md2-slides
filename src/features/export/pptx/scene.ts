import { fontName, hex, hardShadows, over, parseColor, transformText, type Rgba } from "./css";

/**
 * Reads a rendered slide into a list of PowerPoint objects, in paint order: text boxes, shapes and
 * tables that stay editable, and pictures for what PowerPoint can't express (icons, images,
 * diagrams, formulas, gradients). Positions are CSS pixels relative to the slide.
 *
 * Blocks can say how they should be read with `data-export`:
 *   table    children are rows, grandchildren are cells
 *   lines    children are rows of one text; the spans of a row are columns
 *   picture  always a picture
 *   paths    an SVG whose lines become PowerPoint arrows: each path has its corners in `data-points`
 */

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Run {
  text: string;
  color: string;
  font: string;
  /** Font size in CSS px. */
  size: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  /** Letter spacing in CSS px. */
  spacing: number;
  highlight?: string;
}

export interface Shape {
  kind: "shape";
  box: Box;
  fill?: { color: string; alpha: number };
  line?: { color: string; alpha: number; width: number };
  radius: number;
}

export interface Text {
  kind: "text";
  box: Box;
  paragraphs: Run[][];
  align: "left" | "center" | "right";
  /** Line height in CSS px (0 = the font's own). */
  leading: number;
  wrap: boolean;
}

export interface Cell {
  runs: Run[];
  align: "left" | "center" | "right";
  fill?: string;
}

export interface Table {
  kind: "table";
  box: Box;
  cols: number[];
  rows: { height: number; cells: Cell[] }[];
  /** Cell padding: [x, y] in CSS px. */
  pad: [number, number];
  rule?: string;
}

export interface Picture {
  kind: "picture";
  box: Box;
  /** Drawn by the element itself (`own`), or with everything inside it (`full`). */
  mode: "own" | "full";
  el: Element;
}

/** A line with right angles and an arrowhead at its end (and start). */
export interface Arrow {
  kind: "arrow";
  points: [number, number][];
  color: string;
  width: number;
  dashed: boolean;
  both: boolean;
}

export type SceneObject = Shape | Text | Table | Picture | Arrow;

const PICTURE_TAGS = new Set(["svg", "canvas", "video", "img"]);
const isIcon = (el: Element) => el.tagName === "I" && el.classList.contains("ph");
const css = (el: Element) => el.ownerDocument.defaultView!.getComputedStyle(el);

/** How much bigger the element is drawn than its computed styles say (CSS `zoom` on it or its parents). */
function zoomOf(el: Element): number {
  const native = (el as HTMLElement & { currentCSSZoom?: number }).currentCSSZoom;
  if (native) return native;
  let z = 1;
  for (let e: Element | null = el; e; e = e.parentElement) z *= parseFloat(css(e).zoom) || 1;
  return z;
}

/** Reads one slide. `slide` is the element with the slide's background, already laid out. */
export function readScene(slide: Element, background: Rgba, origin: Box = { x: 0, y: 0, w: 0, h: 0 }): SceneObject[] {
  const frame = slide.getBoundingClientRect();
  const out: SceneObject[] = [];
  const place = (r: { left: number; top: number; width: number; height: number }): Box => ({ x: r.left - frame.left + origin.x, y: r.top - frame.top + origin.y, w: r.width, h: r.height });
  const visible = (b: Box) => b.w > 0.2 && b.h > 0.2 && b.x < frame.width + origin.x && b.y < frame.height + origin.y && b.x + b.w > origin.x && b.y + b.h > origin.y;

  /** Does the element need to be a picture as a whole? */
  const wholePicture = (el: Element, s: CSSStyleDeclaration) => {
    if (PICTURE_TAGS.has(el.tagName.toLowerCase()) || isIcon(el)) return true;
    if (el.getAttribute("data-export") === "picture") return true;
    if (el.classList.contains("m2s-math") || el.classList.contains("m2s-mermaid")) return true;
    if (/text/.test(s.webkitBackgroundClip || s.backgroundClip)) return true;
    // Rotated or skewed: only plain moves and scales keep their shape in a bounding box.
    const m = s.transform.match(/^matrix\(([^)]+)\)$/)?.[1].split(",").map(Number);
    if (m && (Math.abs(m[1]) > 0.01 || Math.abs(m[2]) > 0.01)) return true;
    // Cropped images (rounded, circles, diagonal cuts) keep their crop.
    return (s.overflow !== "visible" || s.clipPath !== "none") && !el.textContent?.trim() && !!el.querySelector("img, svg, video, canvas, i.ph");
  };

  /** The element's own background, outline and edges. Returns the colour its content sits on. */
  const paint = (el: Element, s: CSSStyleDeclaration, box: Box, alpha: number, base: Rgba): Rgba => {
    const z = zoomOf(el);
    if (s.backgroundImage !== "none" || s.clipPath !== "none") {
      out.push({ kind: "picture", box, mode: "own", el });
      return base;
    }
    const fill = parseColor(s.backgroundColor);
    const radius = Math.min(parseFloat(s.borderTopLeftRadius) * (/%$/.test(s.borderTopLeftRadius) ? box.w / 100 / z : 1) * z || 0, box.w / 2, box.h / 2);
    let line: Shape["line"];
    const edges: Shape[] = [];
    const edge = (color: Rgba, b: Box) => edges.push({ kind: "shape", box: b, fill: { color: hex(color), alpha: color.a * alpha }, radius: 0 });
    let ring = 0;
    for (const sh of hardShadows(s.boxShadow)) {
      if (!sh.inset) {
        // Rings around the element; the first listed is the innermost.
        if (sh.x || sh.y || sh.spread <= ring) continue;
        const mid = ((ring + sh.spread) / 2) * z;
        edges.push({ kind: "shape", box: { x: box.x - mid, y: box.y - mid, w: box.w + 2 * mid, h: box.h + 2 * mid }, line: { color: hex(sh.color), alpha: sh.color.a * alpha, width: (sh.spread - ring) * z }, radius: radius ? radius + mid : 0 });
        ring = sh.spread;
      } else if (sh.spread > 0) line ??= { color: hex(sh.color), alpha: sh.color.a * alpha, width: sh.spread * z };
      else if (sh.y) edge(sh.color, { ...box, y: sh.y > 0 ? box.y : box.y + box.h + sh.y * z, h: Math.abs(sh.y) * z });
      else if (sh.x) edge(sh.color, { ...box, x: sh.x > 0 ? box.x : box.x + box.w + sh.x * z, w: Math.abs(sh.x) * z });
    }
    const borders = (["Top", "Right", "Bottom", "Left"] as const).map((side) => ({ side, w: s[`border${side}Style`] === "none" ? 0 : (parseFloat(s[`border${side}Width`]) || 0) * z, c: parseColor(s[`border${side}Color`]) }));
    if (borders.every((b) => b.w > 0 && b.c)) line ??= { color: hex(borders[0].c!), alpha: borders[0].c!.a * alpha, width: borders[0].w };
    else
      for (const b of borders) {
        if (!b.w || !b.c) continue;
        if (b.side === "Top") edge(b.c, { ...box, h: b.w });
        if (b.side === "Bottom") edge(b.c, { ...box, y: box.y + box.h - b.w, h: b.w });
        if (b.side === "Left") edge(b.c, { ...box, w: b.w });
        if (b.side === "Right") edge(b.c, { ...box, x: box.x + box.w - b.w, w: b.w });
      }
    // Outlines are drawn inside the edge here, and centred on it in PowerPoint.
    const half = (line?.width ?? 0) / 2;
    const drawn = { x: box.x + half, y: box.y + half, w: Math.max(0.1, box.w - 2 * half), h: Math.max(0.1, box.h - 2 * half) };
    if (fill || line) out.push({ kind: "shape", box: drawn, fill: fill ? { color: hex(fill), alpha: fill.a * alpha } : undefined, line, radius });
    out.push(...edges);
    return fill ? over({ ...fill, a: fill.a * alpha }, base) : base;
  };

  /** Text of `nodes` as styled runs. Icons inside the text become pictures, with a gap left for them. */
  const runsOf = (nodes: Iterable<Node>, alpha: number, base: Rgba): Run[] => {
    const runs: Run[] = [];
    const visit = (node: Node, a: number, on: Rgba, decoration: string, highlight?: string) => {
      const el = node.nodeType === 1 ? (node as Element) : null;
      if (!el) {
        const parent = node.parentElement;
        if (node.nodeType !== 3 || !parent || !node.textContent) return;
        const s = css(parent);
        const z = zoomOf(parent);
        const pre = s.whiteSpace.startsWith("pre");
        let text = pre ? node.textContent : node.textContent.replace(/\s+/g, " ");
        if (!pre && (!runs.length || runs[runs.length - 1].text.endsWith(" "))) text = text.replace(/^ /, "");
        text = transformText(text, s.textTransform);
        if (!text) return;
        const c = parseColor(s.color);
        runs.push({
          text,
          color: hex(c ? over({ ...c, a: c.a * a }, on) : on),
          font: fontName(s.fontFamily),
          size: parseFloat(s.fontSize) * z,
          bold: +s.fontWeight >= 600,
          italic: s.fontStyle === "italic",
          underline: /underline/.test(decoration),
          strike: /line-through/.test(decoration),
          spacing: (parseFloat(s.letterSpacing) || 0) * z,
          ...(highlight ? { highlight } : {}),
        });
        return;
      }
      const s = css(el);
      if (s.display === "none" || s.visibility === "hidden") return;
      if (el.tagName === "BR") return void runs.push({ text: "\n", color: hex(on), font: "Arial", size: 12, bold: false, italic: false, underline: false, strike: false, spacing: 0 });
      const op = a * (parseFloat(s.opacity) || 0);
      if (wholePicture(el, s)) {
        const box = place(el.getBoundingClientRect());
        if (!visible(box)) return;
        out.push({ kind: "picture", box, mode: "full", el });
        const size = parseFloat(css(el.parentElement ?? el).fontSize) * zoomOf(el);
        // Non-breaking spaces are about a quarter of the font size wide.
        runs.push({ text: "\u00a0".repeat(Math.max(1, Math.round(box.w / (size * 0.26)))), color: hex(on), font: "Arial", size, bold: false, italic: false, underline: false, strike: false, spacing: 0 });
        return;
      }
      const bg = parseColor(s.backgroundColor);
      const mark = bg ? over({ ...bg, a: bg.a * op }, on) : null;
      for (const child of el.childNodes) visit(child, op, mark ?? on, `${decoration} ${s.textDecorationLine}`, mark ? hex(mark) : highlight);
    };
    for (const n of nodes) visit(n, alpha, base, n.parentElement ? css(n.parentElement).textDecorationLine : "");
    if (runs.length) {
      const last = runs[runs.length - 1];
      last.text = last.text.replace(/ +$/, "") || last.text;
    }
    return runs;
  };

  const alignOf = (s: CSSStyleDeclaration): Text["align"] => (s.textAlign === "center" ? "center" : /right|end/.test(s.textAlign) ? "right" : "left");

  /** Centred by its flex or grid parent rather than by `text-align`. */
  const centredByParent = (el: Element) => {
    const p = el.parentElement;
    if (!p) return false;
    const s = css(p);
    if (s.display.includes("grid")) return s.justifyItems === "center";
    if (s.display.includes("flex")) return s.flexDirection.startsWith("column") ? s.alignItems === "center" : s.justifyContent === "center";
    return false;
  };

  const emitText = (el: Element, s: CSSStyleDeclaration, nodes: Node[], alpha: number, base: Rgba) => {
    const range = el.ownerDocument.createRange();
    range.setStartBefore(nodes[0]);
    range.setEndAfter(nodes[nodes.length - 1]);
    const ink = place(range.getBoundingClientRect());
    if (!visible(ink)) return;
    const runs = runsOf(nodes, alpha, base);
    if (!runs.some((r) => r.text.trim())) return;
    const z = zoomOf(el);
    const leading = (parseFloat(s.lineHeight) || 0) * z;
    const size = Math.max(...runs.map((r) => r.size));
    const lines = Math.max(1, Math.round(ink.h / (leading || size * 1.2)));
    let align = alignOf(s);
    // `display: grid; place-items: center` (numbers in circles, for example) centres its own text.
    if (align === "left" && (centredByParent(el) || (s.display.includes("grid") && s.justifyItems === "center") || (s.display.includes("flex") && s.justifyContent === "center"))) align = "center";
    const wrap = lines > 1 && !s.whiteSpace.startsWith("pre") && s.whiteSpace !== "nowrap";
    if (!wrap) return void out.push({ kind: "text", box: ink, paragraphs: splitLines(runs), align, leading: lines > 1 ? leading : 0, wrap: false });
    // A little wider than the longest line, so small font differences don't move the line breaks.
    const slack = ink.w * 0.03;
    // `ink` starts at the top of the first line's glyphs; PowerPoint starts at the top of its line.
    const lift = leading ? ((range.getClientRects()[0]?.height ?? leading) - leading) / 2 : 0;
    const box = { x: align === "center" ? ink.x - slack / 2 : align === "right" ? ink.x - slack : ink.x, y: ink.y + lift, w: ink.w + slack, h: ink.h - 2 * lift };
    out.push({ kind: "text", box, paragraphs: splitLines(runs), align, leading, wrap: true });
  };

  const readTable = (el: Element, alpha: number, base: Rgba) => {
    const rowEls = el.tagName === "TABLE" ? [...(el as HTMLTableElement).rows] : [...el.children];
    let rule: string | undefined;
    const rows = rowEls.map((row) => {
      const rs = css(row);
      const fill = parseColor(rs.backgroundColor);
      const on = fill ? over({ ...fill, a: fill.a * alpha }, base) : base;
      const shadow = hardShadows(rs.boxShadow).find((x) => x.inset)?.color;
      if (shadow) rule ??= hex(over(shadow, base));
      return {
        height: row.getBoundingClientRect().height,
        cells: [...row.children].map((cell): Cell => {
          const cs = css(cell);
          const border = parseFloat(cs.borderBottomWidth) ? parseColor(cs.borderBottomColor) : null;
          if (border) rule ??= hex(over(border, base));
          return { runs: runsOf(cell.childNodes, alpha, on), align: alignOf(cs), fill: fill ? hex(on) : undefined };
        }),
      };
    });
    const first = rowEls[0];
    const cellEl = first?.children[0];
    if (!cellEl) return;
    const cs = css(cellEl);
    const z = zoomOf(cellEl);
    out.push({
      kind: "table",
      box: place(el.getBoundingClientRect()),
      cols: [...first.children].map((c) => c.getBoundingClientRect().width),
      rows,
      pad: [parseFloat(cs.paddingLeft) * z, parseFloat(cs.paddingTop) * z],
      rule,
    });
  };

  /** Rows of code or terminal output as one text box (one per column), so they are edited as text. */
  const readLines = (el: Element, alpha: number, base: Rgba) => {
    const s = css(el);
    const z = zoomOf(el);
    const leading = (parseFloat(s.lineHeight) || 0) * z;
    const columns: { box: Box; paragraphs: Run[][] }[] = [];
    const add = (i: number, row: number, cell: Element, a: number, on: Rgba) => {
      const box = place(cell.getBoundingClientRect());
      const col = (columns[i] ??= { box: { ...box }, paragraphs: [] });
      const right = Math.max(col.box.x + col.box.w, box.x + box.w);
      col.box.x = Math.min(col.box.x, box.x);
      col.box.w = right - col.box.x;
      col.box.h = box.y + box.h - col.box.y;
      while (col.paragraphs.length < row) col.paragraphs.push([]);
      col.paragraphs.push(runsOf([cell], a, on));
    };
    [...el.children].forEach((row, k) => {
      const rs = css(row);
      const a = alpha * (parseFloat(rs.opacity) || 0);
      const on = paint(row, rs, place(row.getBoundingClientRect()), a, base);
      if (rs.display.includes("flex")) [...row.children].forEach((cell, i) => add(i, k, cell, a, on));
      else add(0, k, row, a, on);
    });
    for (const c of columns) out.push({ kind: "text", box: c.box, paragraphs: c.paragraphs, align: "left", leading, wrap: false });
  };

  const readPaths = (svg: SVGSVGElement, alpha: number, base: Rgba) => {
    const box = place(svg.getBoundingClientRect());
    const k = box.w / svg.viewBox.baseVal.width;
    for (const path of svg.querySelectorAll("path[data-points]")) {
      const s = css(path);
      const c = parseColor(s.stroke);
      if (!c) continue;
      const points = path.getAttribute("data-points")!.split(" ").map((p) => p.split(",").map(Number)).map(([x, y]): [number, number] => [box.x + x * k, box.y + y * k]);
      out.push({ kind: "arrow", points, color: hex(over({ ...c, a: c.a * alpha }, base)), width: (parseFloat(s.strokeWidth) || 1) * k, dashed: s.strokeDasharray !== "none", both: path.hasAttribute("data-both") });
    }
  };

  const walk = (el: Element, alpha: number, base: Rgba) => {
    const s = css(el);
    if (s.display === "none") return;
    const a = alpha * (Number.isNaN(parseFloat(s.opacity)) ? 1 : parseFloat(s.opacity));
    if (a <= 0.01) return;
    const box = place(el.getBoundingClientRect());
    const shown = visible(box) && s.visibility !== "hidden";
    if (el.tagName === "IFRAME") return;
    if (el.getAttribute("data-export") === "paths") {
      if (shown) readPaths(el as SVGSVGElement, a, base);
      return;
    }
    if (wholePicture(el, s)) {
      if (shown) out.push({ kind: "picture", box, mode: "full", el });
      return;
    }
    const mode = el.getAttribute("data-export");
    const on = shown && el !== slide ? paint(el, s, box, a, base) : base;
    if (mode === "table" || el.tagName === "TABLE") return readTable(el, a, on);
    if (mode === "lines") return readLines(el, a, on);
    // Consecutive text and inline elements form one text box; anything else is read on its own.
    let inline: Node[] = [];
    const flush = () => {
      if (inline.some((n) => n.textContent?.trim())) emitText(el, s, inline, a, on);
      else for (const n of inline) if (n.nodeType === 1) walk(n as Element, a, on);
      inline = [];
    };
    const blockified = /flex|grid/.test(s.display);
    for (const child of el.childNodes) {
      if (child.nodeType === 3) inline.push(child);
      else if (child.nodeType === 1) {
        const cs = css(child as Element);
        if (!blockified && cs.display === "inline" && cs.position !== "absolute" && cs.position !== "fixed") inline.push(child);
        else {
          flush();
          walk(child as Element, a, on);
        }
      }
    }
    flush();
  };

  walk(slide, 1, background);
  return out;
}

/** Break runs into paragraphs at newlines. */
function splitLines(runs: Run[]): Run[][] {
  const out: Run[][] = [[]];
  for (const r of runs) {
    r.text.split("\n").forEach((t, i) => {
      if (i) out.push([]);
      if (t) out[out.length - 1].push({ ...r, text: t });
    });
  }
  return out;
}
