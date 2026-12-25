/** Parts of the Markdown specification (public/llms-full.txt), so an AI can read only what it needs. */

interface Section {
  title: string;
  text: string;
}

/** Split at ## and ### headings, but not inside code fences. */
export function syntaxSections(spec: string): Section[] {
  const out: Section[] = [];
  let fence = "";
  for (const line of spec.split("\n")) {
    const mark = /^(`{3,}|~{3,})/.exec(line)?.[1];
    if (mark && !fence) fence = mark;
    else if (mark && fence && mark[0] === fence[0] && mark.length >= fence.length && line.trim() === mark) fence = "";
    const heading = fence || mark ? null : /^#{2,3}\s+(.+)$/.exec(line);
    if (heading) out.push({ title: heading[1], text: line });
    else if (out.length) out[out.length - 1].text += "\n" + line;
  }
  return out.map((s) => ({ ...s, text: s.text.trim() })).filter((s) => s.text.includes("\n"));
}

/** Needed for any deck, whatever is on it. */
const BASICS = ["File structure", "Slide text", "Slide directives"];

/**
 * The whole spec, or with topics ("chart, code") only the matching sections. "basics" is how a file and
 * a slide are written. A topic that isn't found is named, with the list of topics there are.
 */
export function syntaxFor(spec: string, topics?: string): string {
  const asked = (topics ?? "").toLowerCase().split(",").map((t) => t.trim()).filter(Boolean);
  if (!asked.length) return spec;
  const sections = syntaxSections(spec);
  const found = new Set<Section>();
  const missing: string[] = [];
  for (const topic of asked) {
    const word = topic.length > 3 ? topic.replace(/s$/, "") : topic;
    const hits = topic === "basics" ? sections.filter((s) => BASICS.includes(s.title)) : sections.filter((s) => s.title.toLowerCase().includes(word));
    const inText = hits.length ? hits : sections.filter((s) => s.text.toLowerCase().includes(word)).slice(0, 2);
    if (!inText.length) missing.push(topic);
    inText.forEach((s) => found.add(s));
  }
  return [
    ...sections.filter((s) => found.has(s)).map((s) => s.text),
    ...(missing.length ? [`Not found: ${missing.join(", ")}.`] : []),
    `Topics: basics, ${sections.map((s) => s.title.split(" — ")[0]).filter((t) => !BASICS.includes(t)).join(", ")}`,
  ].join("\n\n");
}
