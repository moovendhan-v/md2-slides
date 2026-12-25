import { all, at, kids, parseXml, type Xml } from "./xml";
import type { Background, Box, ChartItem, Crop, DiagramItem, Item, LineItem, Para, Presentation, Run, SourceSlide } from "./types";

/** Reads a PowerPoint file (its parts, already unzipped) into slides with texts, pictures, tables and charts. */

/** The XML parts of the file by path: `ppt/slides/slide1.xml`. */
export type Parts = Record<string, string>;

type Rels = Record<string, { type: string; target: string; external: boolean }>;

interface Part {
  path: string;
  xml: Xml;
  rels: Rels;
}

/** Shapes that stand on a layout or a master, to look up what a slide leaves out. */
interface Placeholder {
  type: string;
  idx: string;
  sp: Xml;
}

interface Colors {
  /** By scheme name (`accent1`, `bg1`), after the master's colour map. */
  scheme: Record<string, string>;
}

/** From a shape's own units to percent of the slide. */
interface Frame {
  dx: number;
  dy: number;
  sx: number;
  sy: number;
}

const resolve = (from: string, target: string) => {
  if (target.startsWith("/")) return target.slice(1);
  const out = from.split("/").slice(0, -1);
  for (const p of target.split("/")) if (p === "..") out.pop();
    else if (p !== ".") out.push(p);
  return out.join("/");
};

class Reader {
  private seen = new Map<string, Part | undefined>();
  constructor(private parts: Parts) {}

  part(path: string | undefined): Part | undefined {
    if (!path) return undefined;
    if (!this.seen.has(path)) {
      const src = this.parts[path];
      const rels: Rels = {};
      const cut = path.lastIndexOf("/");
      for (const r of all(parseXml(this.parts[`${path.slice(0, cut)}/_rels/${path.slice(cut + 1)}.rels`] ?? ""), "Relationship")) {
        const external = r.attrs.TargetMode === "External";
        rels[r.attrs.Id] = { type: r.attrs.Type?.split("/").pop() ?? "", target: external ? r.attrs.Target : resolve(path, r.attrs.Target ?? ""), external };
      }
      this.seen.set(path, src === undefined ? undefined : { path, xml: parseXml(src), rels });
    }
    return this.seen.get(path);
  }

  /** The first related part of a kind: `slideLayout`, `notesSlide`. */
  related = (p: Part | undefined, type: string) => this.part(Object.values(p?.rels ?? {}).find((r) => r.type === type)?.target);
}

// Colours

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const hex2 = (n: number) => Math.round(clamp(n) * 255).toString(16).padStart(2, "0");

/** Lighter and darker versions of a colour, the way PowerPoint writes them. */
function shaded(hex: string, mods: Xml[]): string {
  let rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  for (const m of mods) {
    const v = +(m.attrs.val ?? 100000) / 100000;
    if (m.name === "tint") rgb = rgb.map((c) => c * v + 1 - v);
    if (m.name === "shade") rgb = rgb.map((c) => c * v);
    if (m.name === "lumMod" || m.name === "lumOff") {
      const max = Math.max(...rgb);
      const min = Math.min(...rgb);
      const l = (max + min) / 2;
      const to = clamp(m.name === "lumMod" ? l * v : l + v);
      const spread = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
      const c = (1 - Math.abs(2 * to - 1)) * spread;
      rgb = rgb.map((x) => (max === min ? to : ((x - min) / (max - min)) * c + to - c / 2));
    }
  }
  return `#${rgb.map(hex2).join("")}`;
}

function colorOf(el: Xml | undefined, colors: Colors, own?: string): string | undefined {
  for (const c of el?.children ?? []) {
    const base =
      c.name === "srgbClr" ? `#${c.attrs.val}` : c.name === "sysClr" ? `#${c.attrs.lastClr ?? (c.attrs.val === "window" ? "FFFFFF" : "000000")}` : c.name === "schemeClr" ? (c.attrs.val === "phClr" ? own : colors.scheme[c.attrs.val]) : undefined;
    if (base && /^#[0-9a-f]{6}$/i.test(base)) return shaded(base.toLowerCase(), c.children);
  }
  return undefined;
}

function colorsOf(theme: Part | undefined, master: Part | undefined): Colors {
  const own: Record<string, string> = {};
  for (const c of all(theme?.xml, "clrScheme")[0]?.children ?? []) {
    const hex = colorOf(c, { scheme: {} });
    if (hex) own[c.name] = hex;
  }
  const scheme = { ...own, bg1: own.lt1, tx1: own.dk1, bg2: own.lt2, tx2: own.dk2 };
  for (const [k, v] of Object.entries(at(master?.xml, "sldMaster", "clrMap")?.attrs ?? {})) if (own[v]) scheme[k as "bg1"] = own[v];
  return { scheme };
}

function fillOf(props: Xml | undefined, part: Part, colors: Colors, own?: string): Background | undefined {
  const solid = colorOf(at(props, "solidFill"), colors, own);
  if (solid) return { css: solid, color: solid };
  const picture = part.rels[at(props, "blipFill", "blip")?.attrs["r:embed"] ?? ""];
  if (picture && !picture.external) return { media: picture.target };
  const gradient = at(props, "gradFill");
  const stops = kids(at(gradient, "gsLst"), "gs").map((s) => ({ at: +(s.attrs.pos ?? 0) / 1000, color: colorOf(s, colors, own) })).filter((s) => s.color).sort((a, b) => a.at - b.at);
  if (!stops.length) return undefined;
  const turn = (+(at(gradient, "lin")?.attrs.ang ?? 5400000) / 60000 + 90) % 360;
  return { css: `linear-gradient(${Math.round(turn)}deg, ${stops.map((s) => `${s.color} ${Math.round(s.at)}%`).join(", ")})`, color: stops[Math.floor(stops.length / 2)].color };
}

function backgroundOf(part: Part | undefined, colors: Colors): Background | undefined {
  const bg = part && all(part.xml, "cSld")[0] && at(all(part.xml, "cSld")[0], "bg");
  if (!bg) return undefined;
  const byTheme = colorOf(at(bg, "bgRef"), colors);
  return fillOf(at(bg, "bgPr"), part, colors) ?? (byTheme ? { css: byTheme, color: byTheme } : undefined);
}

// Shapes

/** Several ways to show one thing: the first this app can read. */
function plainChildren(el: Xml | undefined): Xml[] {
  return (el?.children ?? []).flatMap((c) => {
    if (c.name !== "AlternateContent") return [c];
    const choice = at(c, "Choice");
    // Newer chart kinds and 3D models come with a picture for older programs.
    const newer = all(choice, "graphicData").some((g) => !/\/(chart|table|diagram)$/.test(g.attrs.uri ?? "")) || all(choice, "model3d").length > 0;
    const fallback = at(c, "Fallback");
    return plainChildren(newer && fallback?.children.length ? fallback : (choice ?? fallback));
  });
}

function boxOf(xfrm: Xml | undefined, f: Frame): Box | undefined {
  const off = at(xfrm, "off")?.attrs;
  const ext = at(xfrm, "ext")?.attrs;
  if (!off || !ext) return undefined;
  let [x, y, w, h] = [+off.x, +off.y, +ext.cx, +ext.cy];
  // Turned on its side: the box it takes up on the slide.
  const turned = Math.abs(((+(xfrm!.attrs.rot ?? 0) / 60000) % 180) - 90) < 45;
  if (turned) [x, y, w, h] = [x + (w - h) / 2, y + (h - w) / 2, h, w];
  return { x: x * f.sx + f.dx, y: y * f.sy + f.dy, w: w * f.sx, h: h * f.sy };
}

const cropOf = (rect: Xml | undefined): Crop | undefined => {
  const [l, t, r, b] = ["l", "t", "r", "b"].map((k) => Math.max(0, +(rect?.attrs[k] ?? 0) / 100000));
  return l + t + r + b > 0.005 && l + r < 0.98 && t + b < 0.98 ? { l, t, r, b } : undefined;
};

const phOf = (sp: Xml) => sp.children.filter((c) => /^nv\w+Pr$/.test(c.name)).map((c) => at(c, "nvPr", "ph")).find(Boolean);
const phType = (ph: Xml) => (ph.attrs.type === "ctrTitle" ? "title" : (ph.attrs.type ?? "obj"));
const placeholders = (p: Part | undefined): Placeholder[] =>
  all(p?.xml, "spTree").flatMap((t) => t.children).flatMap((sp) => {
    const ph = phOf(sp);
    return ph ? [{ type: phType(ph), idx: ph.attrs.idx ?? "", sp }] : [];
  });

/** What the picture shows, if someone wrote it; not its file name. */
const altOf = (name: Xml | undefined) => {
  const t = (name?.attrs.descr ?? "").replace(/\s+/g, " ").trim();
  return /\.\w{3,4}$/.test(t) ? "" : t;
};

const MONO = /mono|courier|consol|menlo|cascadia|source code|fira code|lucida console/i;
/** Repeated on every slide by PowerPoint; md2slides has its own footer and numbers. */
const CHROME = new Set(["dt", "ftr", "sldNum", "hdr"]);

class SlideReader {
  items: Item[] = [];
  lost = new Set<string>();
  private onLayout: Placeholder[];
  private onMaster: Placeholder[];
  private styles: Xml | undefined;

  constructor(private files: Reader, private slide: Part, layout: Part | undefined, master: Part | undefined, private colors: Colors) {
    this.onLayout = placeholders(layout);
    this.onMaster = placeholders(master);
    this.styles = at(master?.xml, "sldMaster", "txStyles");
  }

  read(tree: Xml | undefined, f: Frame) {
    for (const el of plainChildren(tree)) {
      if (el.children.some((c) => /^nv/.test(c.name) && at(c, "cNvPr")?.attrs.hidden === "1")) continue;
      if (el.name === "sp") this.shape(el, f);
      else if (el.name === "pic") this.picture(el, f);
      else if (el.name === "graphicFrame") this.graphic(el, f);
      else if (el.name === "cxnSp") this.line(el, f);
      else if (el.name === "grpSp") this.read(el, this.inGroup(at(el, "grpSpPr", "xfrm"), f));
      else if (el.name === "contentPart") this.lost.add("handwriting");
    }
  }

  private inGroup(x: Xml | undefined, f: Frame): Frame {
    const [off, ext, from, size] = ["off", "ext", "chOff", "chExt"].map((n) => at(x, n)?.attrs);
    if (!off || !ext || !from || !size || !+size.cx || !+size.cy) return f;
    const sx = +ext.cx / +size.cx;
    const sy = +ext.cy / +size.cy;
    return { sx: f.sx * sx, sy: f.sy * sy, dx: f.dx + (+off.x - +from.x * sx) * f.sx, dy: f.dy + (+off.y - +from.y * sy) * f.sy };
  }

  /** The same placeholder on the layout, then on the master. */
  private inherited(ph: Xml): Xml[] {
    const type = phType(ph);
    const idx = ph.attrs.idx ?? "";
    const layout = this.onLayout.find((p) => idx && p.idx === idx) ?? this.onLayout.find((p) => p.type === type);
    const wanted = ["title", "body"].includes(type) ? type : type === "subTitle" || type === "obj" ? "body" : type;
    const master = this.onMaster.find((p) => p.type === (layout?.type === "title" ? "title" : wanted));
    return [layout?.sp, master?.sp].filter((x) => !!x);
  }

  private shape(sp: Xml, f: Frame) {
    const ph = phOf(sp);
    const type = ph && phType(ph);
    if (type && CHROME.has(type)) return;
    const from = ph ? this.inherited(ph) : [];
    const props = at(sp, "spPr");
    const box = [sp, ...from].map((s) => boxOf(at(s, "spPr", "xfrm"), f)).find(Boolean) ?? { x: 5, y: type === "title" ? 5 : 30, w: 90, h: type === "title" ? 15 : 60 };
    const id = at(sp, "nvSpPr", "cNvPr")?.attrs.id ?? "";
    const shape = at(props, "prstGeom")?.attrs.prst ?? (at(props, "custGeom") ? "custom" : "rect");
    const picture = this.slide.rels[at(props, "blipFill", "blip")?.attrs["r:embed"] ?? ""];
    if (picture && !picture.external) this.items.push({ kind: "image", id: `${id}p`, box, media: picture.target, alt: "", crop: undefined });
    const paras = this.paras(at(sp, "txBody"), from, ph ? (type === "title" ? "titleStyle" : "bodyStyle") : "otherStyle", type === "title" || type === "subTitle" || !ph);
    const outlined = !!at(props, "ln") && !at(props, "ln", "noFill") && !!at(props, "ln", "solidFill");
    // Without a fill of its own, a drawn shape takes the one of its style.
    const styled = !at(props, "noFill") && +(at(sp, "style", "fillRef")?.attrs.idx ?? 0) > 0;
    const boxed = !ph && !picture && (!!at(props, "solidFill") || !!at(props, "gradFill") || outlined || styled);
    if (paras.length) this.items.push({ kind: "text", id, box, paras, role: type === "title" ? "title" : type === "subTitle" ? "subtitle" : type ? "body" : undefined, boxed, shape });
    else if (!ph && !picture) this.items.push({ kind: "shape", id, box, boxed, shape });
  }

  /** Paragraphs with something in them. */
  private paras(body: Xml | undefined, from: Xml[], master: string, bare: boolean): Para[] {
    const styles = [at(body, "lstStyle"), ...from.map((s) => at(s, "txBody", "lstStyle")), at(this.styles, master)];
    return kids(body, "p").flatMap((p): Para[] => {
      const own = at(p, "pPr");
      const level = Math.min(8, +(own?.attrs.lvl ?? 0));
      const levels = [own, ...styles.map((s) => at(s, `lvl${level + 1}pPr`))].filter((x) => !!x);
      const mark = levels.flatMap((l) => l.children).find((c) => /^bu(None|Char|AutoNum|Blip)$/.test(c.name))?.name;
      const size = [...kids(p, "r").map((r) => at(r, "rPr")), ...levels.map((l) => at(l, "defRPr"))].map((r) => +(r?.attrs.sz ?? 0)).find(Boolean) || 1800;
      const lines = this.runs(p);
      const faces = kids(p, "r").map((r) => at(r, "rPr", "latin")?.attrs.typeface ?? "");
      const bullet = bare && !own?.children.some((c) => /^bu(Char|AutoNum|Blip)$/.test(c.name)) ? undefined : mark === "buAutoNum" ? "number" : mark === "buChar" || mark === "buBlip" ? "dot" : undefined;
      const mono = faces.length > 0 && faces.every((x) => MONO.test(x));
      // A line break in a list item stays in the item.
      const parts = bullet ? [lines.flatMap((l, i) => (i ? [{ text: " " }, ...l] : l))] : lines;
      return parts.map((runs): Para => ({ runs, level, bullet, size: size / 100, mono })).filter((x) => mono || x.runs.some((r) => r.text.trim()));
    });
  }

  /** A paragraph's texts with their formatting, one list per line. */
  private runs(p: Xml): Run[][] {
    const lines: Run[][] = [[]];
    for (const c of plainChildren(p)) {
      if (c.name === "br") lines.push([]);
      if (c.name === "m" || c.name === "oMathPara" || c.name === "oMath") {
        lines[lines.length - 1].push({ text: all(c, "t").map((t) => t.text).join("") });
        this.lost.add("formulas, now plain text");
      }
      if (c.name !== "r" && c.name !== "fld") continue;
      const r = at(c, "rPr");
      const link = this.slide.rels[at(r, "hlinkClick")?.attrs["r:id"] ?? ""];
      const style = {
        bold: r?.attrs.b === "1", italic: r?.attrs.i === "1", strike: /Strike$/.test(r?.attrs.strike ?? "") && r?.attrs.strike !== "noStrike",
        mark: !!at(r, "highlight"), href: link?.external && /^(https?:|mailto:)/i.test(link.target) ? link.target : undefined,
      };
      (at(c, "t")?.text ?? "").split(/\v|_x000B_|\n/).forEach((text, i) => {
        if (i) lines.push([]);
        const line = lines[lines.length - 1];
        const last = line[line.length - 1];
        if (last && (["bold", "italic", "strike", "mark", "href"] as const).every((k) => (last[k] || false) === (style[k] || false))) last.text += text;
        else if (text) line.push({ text, ...style });
      });
    }
    return lines;
  }

  private picture(pic: Xml, f: Frame) {
    const name = at(pic, "nvPicPr", "cNvPr");
    const ph = phOf(pic);
    const box = [pic, ...(ph ? this.inherited(ph) : [])].map((s) => boxOf(at(s, "spPr", "xfrm"), f)).find(Boolean);
    const blip = at(pic, "blipFill", "blip");
    // The drawing itself, where there is one beside the picture made of it.
    const rel = this.slide.rels[all(blip, "svgBlip")[0]?.attrs["r:embed"] ?? blip?.attrs["r:embed"] ?? ""];
    const media = at(pic, "nvPicPr", "nvPr");
    if (at(media, "videoFile")) this.lost.add("a video, now its picture");
    if (at(media, "audioFile")) return void this.lost.add("sound");
    if (!box || !rel || rel.external) return void this.lost.add("a linked picture");
    this.items.push({ kind: "image", id: name?.attrs.id ?? "", box, media: rel.target, alt: altOf(name), crop: cropOf(at(pic, "blipFill", "srcRect")) });
  }

  private line(el: Xml, f: Frame) {
    const box = boxOf(at(el, "spPr", "xfrm"), f);
    if (!box) return;
    const c = at(el, "nvCxnSpPr", "cNvCxnSpPr");
    const ln = at(el, "spPr", "ln");
    const tip = (n: string) => !["none", undefined].includes(at(ln, n)?.attrs.type);
    const arrow: LineItem["arrow"] = tip("tailEnd") ? (tip("headEnd") ? "both" : "end") : tip("headEnd") ? "start" : "none";
    this.items.push({ kind: "line", id: at(el, "nvCxnSpPr", "cNvPr")?.attrs.id ?? "", box, from: at(c, "stCxn")?.attrs.id, to: at(c, "endCxn")?.attrs.id, arrow, dashed: /dash|dot/i.test(at(ln, "prstDash")?.attrs.val ?? "") });
  }

  private graphic(el: Xml, f: Frame) {
    const box = boxOf(at(el, "xfrm"), f);
    const data = at(el, "graphic", "graphicData");
    const id = at(el, "nvGraphicFramePr", "cNvPr")?.attrs.id ?? "";
    if (!box || !data) return;
    const tbl = at(data, "tbl");
    if (tbl) {
      const rows = kids(tbl, "tr").map((tr) =>
        kids(tr, "tc").map((tc): Run[] =>
          tc.attrs.hMerge === "1" || tc.attrs.vMerge === "1" ? [] : kids(at(tc, "txBody"), "p").flatMap((p) => this.runs(p)).filter((l) => l.some((r) => r.text.trim())).flatMap((l, i) => (i ? [{ text: " " }, ...l] : l)),
        ),
      );
      if (rows.length) this.items.push({ kind: "table", id, box, rows });
      return;
    }
    const chart = at(data, "chart")?.attrs["r:id"];
    if (chart) {
      const read = readChart(this.files.part(this.slide.rels[chart]?.target)?.xml);
      if (read) this.items.push({ kind: "chart", id, box, ...read });
      else this.lost.add("a chart");
      return;
    }
    const diagram = at(data, "relIds");
    if (diagram) {
      const part = (k: string) => this.files.part(this.slide.rels[diagram.attrs[k] ?? ""]?.target)?.xml;
      const read = readDiagram(part("r:dm"), part("r:lo"));
      if (read) this.items.push({ kind: "diagram", id, box, ...read });
      else this.lost.add("a SmartArt drawing");
      return;
    }
    // Embedded spreadsheets and the like bring a picture of themselves.
    const picture = all(data, "pic")[0];
    if (picture) this.picture({ ...picture, children: picture.children.map((c) => (c.name === "spPr" ? { ...c, children: [at(el, "xfrm")!] } : c)) }, f);
    else this.lost.add("an embedded object");
  }
}

const CHARTS: Record<string, ChartItem["style"]> = {
  barChart: "column", bar3DChart: "column", lineChart: "line", line3DChart: "line", areaChart: "line", area3DChart: "line", radarChart: "line",
  pieChart: "pie", pie3DChart: "pie", ofPieChart: "pie", doughnutChart: "donut",
};

function points(el: Xml | undefined): string[] {
  const out: string[] = [];
  const cache = all(el, "strCache")[0] ?? all(el, "numCache")[0] ?? all(el, "strLit")[0] ?? all(el, "numLit")[0] ?? all(el, "lvl")[0];
  for (const p of kids(cache, "pt")) out[+(p.attrs.idx ?? out.length)] = at(p, "v")?.text.replace(/\s+/g, " ").trim() ?? "";
  return Array.from(out, (x) => x ?? "");
}

/** 0.30000000000000004 → 0.3; a percent format shows as one. */
function tidy(v: string, format: string): string {
  if (!v || !Number.isFinite(+v)) return v;
  return format.includes("%") ? `${+(+v * 100).toFixed(1)}%` : String(+(+v).toPrecision(6));
}

function readChart(xml: Xml | undefined): Omit<ChartItem, "kind" | "id" | "box"> | null {
  const chart = at(xml, "chartSpace", "chart");
  const plots = at(chart, "plotArea")?.children.filter((c) => c.name in CHARTS) ?? [];
  const main = plots[0];
  if (!main) return null;
  const sers = plots.flatMap((p) => kids(p, "ser"));
  const labels = sers.map((s) => points(at(s, "cat"))).find((l) => l.length) ?? [];
  const series = sers.map((s, i) => {
    const format = all(at(s, "val"), "formatCode")[0]?.text ?? "";
    return { name: points(at(s, "tx"))[0] || at(s, "tx", "v")?.text || `Series ${i + 1}`, values: points(at(s, "val")).map((v) => tidy(v, format)) };
  }).filter((s) => s.values.length);
  if (!series.length) return null;
  const n = Math.max(labels.length, ...series.map((s) => s.values.length));
  const style = at(main, "barDir")?.attrs.val === "bar" ? "bar" : CHARTS[main.name];
  return { style, title: all(at(chart, "title"), "t").map((t) => t.text).join("").trim(), labels: Array.from({ length: n }, (_, i) => labels[i] || String(i + 1)), series };
}

const KINDS: [RegExp, DiagramItem["style"]][] = [
  [/cycle|gear/i, "cycle"], [/pyramid/i, "pyramid"], [/funnel/i, "funnel"], [/radial|hub/i, "hub"], [/process|chevron|arrow|timeline|step/i, "pipeline"],
];

/** SmartArt: its texts and which is below which. */
function readDiagram(data: Xml | undefined, layout: Xml | undefined): Omit<DiagramItem, "kind" | "id" | "box"> | null {
  const texts = new Map<string, string>();
  let doc = "";
  for (const p of all(data, "pt")) {
    const type = p.attrs.type ?? "node";
    if (type === "doc") doc = p.attrs.modelId;
    if (type === "node" || type === "asst") texts.set(p.attrs.modelId, kids(at(p, "t"), "p").map((x) => all(x, "t").map((t) => t.text).join("")).join(" ").replace(/\s+/g, " ").trim());
  }
  const links = all(data, "cxn").filter((c) => (c.attrs.type ?? "parOf") === "parOf").sort((a, b) => +(a.attrs.srcOrd ?? 0) - +(b.attrs.srcOrd ?? 0));
  const out: DiagramItem["points"] = [];
  const seen = new Set<string>();
  const walk = (id: string, level: number) => {
    for (const l of links) {
      if (l.attrs.srcId !== id || seen.has(l.attrs.destId)) continue;
      seen.add(l.attrs.destId);
      const text = texts.get(l.attrs.destId);
      if (text) out.push({ text, level });
      walk(l.attrs.destId, text ? level + 1 : level);
    }
  };
  walk(doc, 0);
  if (!out.length) return null;
  const name = all(layout, "layoutDef")[0]?.attrs.uniqueId ?? "";
  return { style: KINDS.find(([re]) => re.test(name.split("/").pop() ?? ""))?.[1] ?? "list", points: out };
}

function readNotes(p: Part | undefined): string {
  const body = placeholders(p).find((x) => x.type === "body");
  return kids(at(body?.sp, "txBody"), "p").map((x) => x.children.map((c) => (c.name === "br" ? "\n" : (at(c, "t")?.text ?? ""))).join("")).join("\n").trim();
}

export function readPptx(parts: Parts): Presentation {
  const files = new Reader(parts);
  const main = Object.values(files.part("[Content_Types].xml") ? parseRels(parts["_rels/.rels"]) : {}).find((r) => r.type === "officeDocument")?.target ?? "ppt/presentation.xml";
  const show = files.part(main);
  const root = at(show?.xml, "presentation");
  if (!show || !root) throw new Error("This is not a PowerPoint presentation.");
  const size = at(root, "sldSz")?.attrs;
  const [cx, cy] = [+(size?.cx ?? 0) || 12192000, +(size?.cy ?? 0) || 6858000];
  const frame: Frame = { dx: 0, dy: 0, sx: 100 / cx, sy: 100 / cy };

  const slides = kids(at(root, "sldIdLst"), "sldId").flatMap((s): SourceSlide[] => {
    const slide = files.part(show.rels[s.attrs["r:id"]]?.target);
    if (!slide) return [];
    const layout = files.related(slide, "slideLayout");
    const master = files.related(layout, "slideMaster");
    const colors = colorsOf(files.related(master, "theme"), master);
    const reader = new SlideReader(files, slide, layout, master, colors);
    reader.read(all(slide.xml, "spTree")[0], frame);
    if (all(at(slide.xml, "sld", "timing"), "cTn").some((c) => c.attrs.presetClass)) reader.lost.add("animations");
    return [{
      hidden: at(slide.xml, "sld")?.attrs.show === "0",
      layout: at(layout?.xml, "sldLayout")?.attrs.type ?? "",
      items: reader.items,
      notes: readNotes(files.related(slide, "notesSlide")),
      background: backgroundOf(slide, colors) ?? backgroundOf(layout, colors) ?? backgroundOf(master, colors),
      colors: [...new Set([...all(slide.xml, "srgbClr").map((c) => `#${c.attrs.val?.toLowerCase()}`), ...all(slide.xml, "schemeClr").map((c) => colors.scheme[c.attrs.val] ?? "")])],
      lost: [...reader.lost],
    }];
  });
  if (!slides.length) throw new Error("There are no slides in this file.");
  const master = files.related(show, "slideMaster");
  const colors = colorsOf(files.related(master, "theme"), master);
  return { slides, ratio: cx / cy, accent: colors.scheme.accent1, background: backgroundOf(master, colors) };
}

const parseRels = (src = ""): Rels => Object.fromEntries(all(parseXml(src), "Relationship").map((r) => [r.attrs.Id, { type: r.attrs.Type?.split("/").pop() ?? "", target: (r.attrs.Target ?? "").replace(/^\//, ""), external: false }]));
