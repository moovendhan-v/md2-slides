import { ARROW, COMMENT } from "./parse";

export type ArchToken = "name" | "box" | "short" | "icon" | "role" | "arrow" | "main" | "dashed" | "label" | "keyword" | "mark" | "comment";

const lead = (s: string) => s.match(/^\s*/)![0];

/** `short = Name [icon] | small text`, as tokens. */
function declaration(whole: string, name: ArchToken): [string, ArchToken][] {
  const moved = whole.match(/(\s*@[+-]\d{1,3}[+-]\d{1,3})?(\s+@(right|left|top|bottom)(-(right|left|top|bottom))?([+-]\d{1,3})*)?\s*$/);
  const t = moved?.[0].trim() ? whole.slice(0, moved.index) : whole;
  const m = t.match(/^(\s*)([\w-]+)(\s*=\s*)(?=\S)/);
  const out: [string, ArchToken][] = m ? [[m[1] + m[2], "short"], [m[3], "mark"]] : [];
  const rest = m ? t.slice(m[0].length) : t;
  const bar = rest.indexOf("|");
  const head = bar < 0 ? rest : rest.slice(0, bar);
  const icon = head.match(/\[[^\]]+\]\s*$/);
  out.push([icon ? head.slice(0, icon.index) : head, name]);
  if (icon) out.push([icon[0], "icon"]);
  if (bar >= 0) out.push(["|", "mark"], [rest.slice(bar + 1), "role"]);
  if (moved?.[0].trim()) out.push([moved[0], "mark"]);
  return out;
}

/** One line of an ```arch block as tokens, read the way `parseArch` reads it. The text is kept exactly. */
export function archTokens(line: string): [string, ArchToken][] {
  const t = line.trim();
  const at = lead(line);
  let out: [string, ArchToken][];
  if (COMMENT.test(t)) out = [[line, "comment"]];
  else if (t === "}") out = [[line, "box"]];
  else if (/^direction\s*[: ]\s*\w+$/i.test(t)) {
    const word = at.length + "direction".length;
    out = [[line.slice(0, word), "keyword"], [line.slice(word), "label"]];
  } else if (t.endsWith("{")) {
    const brace = line.lastIndexOf("{");
    out = [...declaration(line.slice(0, brace), "box"), [line.slice(brace), "box"]];
  } else {
    // Names and arrows in turn. Split on the arrow alone, so the spaces around it stay with the names.
    const parts: [string, ArchToken][] = [];
    let rest = line;
    for (let m = rest.match(ARROW); m; m = rest.match(ARROW)) {
      const start = m.index! + m[0].indexOf(m[1]);
      const kind = m[1].includes("=") ? "main" : m[1].includes("--") ? "dashed" : "arrow";
      parts.push([rest.slice(0, start), "name"], [m[1], kind]);
      rest = rest.slice(start + m[1].length);
    }
    const colon = parts.length ? rest.indexOf(":") : -1;
    parts.push([colon < 0 ? rest : rest.slice(0, colon), "name"]);
    out = parts.flatMap(([s, k]) =>
      k !== "name" ? [[s, k] as [string, ArchToken]] : !parts[1] ? declaration(s, k) : s.split(/(,)/).flatMap((x) => (x === "," ? [[x, "mark"] as [string, ArchToken]] : declaration(x, k))),
    );
    if (colon >= 0) out.push([":", "mark"], [rest.slice(colon + 1), "label"]);
  }
  return out.filter(([s]) => s);
}
