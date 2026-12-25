import { readdirSync, readFileSync, existsSync } from "node:fs";
import { describe, expect, it } from "vitest";

const DIR = "community/templates";
const all = readdirSync(DIR, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map(({ name: id }) => {
    const read = (f: string) => (existsSync(`${DIR}/${id}/${f}`) ? readFileSync(`${DIR}/${id}/${f}`, "utf8") : "");
    return { id, meta: JSON.parse(read("meta.json")) as { name: string; description: string; look?: Record<string, unknown> }, md: read("deck.md"), html: read("template.html") };
  });

/** Every run of four words. Two texts that share most of them are the same text with small changes. */
const runs = (s: string) => {
  const w = s.toLowerCase().match(/[\p{L}\p{N}[\]:./%-]+/gu) ?? [];
  return new Set(w.map((_, i) => w.slice(i, i + 4).join(" ")).slice(0, -3));
};

function alike(pick: (t: (typeof all)[number]) => string, limit: number): string[] {
  const sets = all.map((t) => ({ id: t.id, runs: runs(pick(t)) })).filter((t) => t.runs.size > 8);
  const found: string[] = [];
  sets.forEach((a, i) => {
    for (const b of sets.slice(i + 1)) {
      const [small, large] = a.runs.size < b.runs.size ? [a.runs, b.runs] : [b.runs, a.runs];
      let same = 0;
      for (const r of small) if (large.has(r)) same++;
      const share = same / (small.size + large.size - same);
      if (share > limit) found.push(`${a.id} and ${b.id}: ${Math.round(share * 100)}% the same`);
    }
  });
  return found;
}

const repeated = (list: string[]) => list.filter((x, i) => list.indexOf(x) !== i);

describe("every template is its own", () => {
  it("has a name and a description that no other has", () => {
    expect(repeated(all.map((t) => t.meta.name.toLowerCase()))).toEqual([]);
    expect(repeated(all.map((t) => t.meta.description.toLowerCase()))).toEqual([]);
  });
  it("is not another layout with small changes", () => expect(alike((t) => t.html, 0.5)).toEqual([]));
  it("is not another deck with small changes", () => expect(alike((t) => t.md, 0.3)).toEqual([]));
  it("is a deck with a look that no other deck has", () => {
    const look = ({ look = {} }: (typeof all)[number]["meta"]) => ["theme", "mode", "accent", "font", "headingFont", "bg"].map((k) => look[k] ?? "").join(" ");
    expect(repeated(all.filter((t) => !t.html).map((t) => look(t.meta)))).toEqual([]);
  });
});
