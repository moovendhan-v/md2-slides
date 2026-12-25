/** A small reader for the XML inside Office files: well-formed, no DTDs. Works without a browser. */

export interface Xml {
  /** Without its prefix: `a:p` is `p`. */
  name: string;
  /** As written: `r:id`. */
  attrs: Record<string, string>;
  children: Xml[];
  text: string;
}

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const point = (n: number) => (n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : "");
const decode = (s: string) =>
  s.includes("&") ? s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) => (hex ? point(parseInt(hex, 16)) : dec ? point(+dec) : (NAMED[name] ?? all))) : s;

const TOKEN = /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<\?[\s\S]*?\?>|<![^>]*>|<\/[^>]+>|<([^\s/>]+)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>|[^<]+/g;
const ATTR = /([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;

export function parseXml(src: string): Xml {
  const root: Xml = { name: "", attrs: {}, children: [], text: "" };
  const open = [root];
  for (const m of src.matchAll(TOKEN)) {
    const top = open[open.length - 1];
    if (m[2]) {
      const el: Xml = { name: m[2].slice(m[2].indexOf(":") + 1), attrs: {}, children: [], text: "" };
      for (const a of m[3].matchAll(ATTR)) el.attrs[a[1]] = decode(a[2] ?? a[3]);
      top.children.push(el);
      if (!m[4]) open.push(el);
    } else if (m[0].startsWith("</")) {
      if (open.length > 1) open.pop();
    } else if (m[1] !== undefined) top.text += m[1];
    else if (!m[0].startsWith("<")) top.text += decode(m[0]);
  }
  return root;
}

/** The child at a path: `at(sp, "nvSpPr", "nvPr", "ph")`. */
export function at(el: Xml | undefined, ...path: string[]): Xml | undefined {
  let here = el;
  for (const name of path) here = here?.children.find((c) => c.name === name);
  return here;
}

export const kids = (el: Xml | undefined, name: string): Xml[] => el?.children.filter((c) => c.name === name) ?? [];

/** Everything called `name` below `el`, in reading order. */
export function all(el: Xml | undefined, name: string, out: Xml[] = []): Xml[] {
  for (const c of el?.children ?? []) {
    if (c.name === name) out.push(c);
    all(c, name, out);
  }
  return out;
}
