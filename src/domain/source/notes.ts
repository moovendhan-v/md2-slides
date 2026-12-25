import { frontMatterEnd } from "./frontmatter";

/**
 * The deck without its speaker notes, for people who are not to read them. Finds them as the engine does
 * (`crates/slide-engine/src/parser`): from a line starting with `Note:`, outside of code and `:::` blocks,
 * to the end of the slide.
 */
export function stripNotes(src: string): string {
  if (!/^\s*note:/im.test(src)) return src;
  const L = src.split("\n");
  const start = frontMatterEnd(L) + 1;
  const out = L.slice(0, start);
  let inside: "" | "code" | "block" | "notes" = "";
  for (const line of L.slice(start)) {
    const l = line.trim();
    if (inside === "code") {
      if (l.startsWith("```")) inside = "";
    } else if (l === "---") {
      if (inside === "notes") out.push("");
      inside = "";
    } else if (inside === "notes") continue;
    else if (inside === "block") {
      if (l === ":::") inside = "";
    } else if (/^note:/i.test(l)) {
      inside = "notes";
      while (out.length > start && !out[out.length - 1].trim()) out.pop();
      continue;
    } else if (l.startsWith("```")) inside = "code";
    else if (/^:::\w/.test(l)) inside = "block";
    out.push(line);
  }
  if (inside === "notes") out.push("");
  return out.join("\n");
}
