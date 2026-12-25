import { readdirSync, readFileSync, existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { STYLES } from "@/domain/deck/styles";
import { frontMatterEnd, withFrontMatter } from "@/domain/source/frontmatter";
import { appendSlides } from "@/domain/source/slides";

const DIR = "community/templates";
const all = readdirSync(DIR, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map(({ name: id }) => {
    const read = (f: string) => (existsSync(`${DIR}/${id}/${f}`) ? readFileSync(`${DIR}/${id}/${f}`, "utf8") : "");
    return { id, meta: JSON.parse(read("meta.json")) as { name: string; description: string; look?: Record<string, string> }, md: read("deck.md"), html: read("template.html") };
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
    const look = ({ look = {} }: (typeof all)[number]["meta"]) => ["theme", "mode", "accent", "font", "headingFont", "bg", "style", "bgColor"].map((k) => look[k] ?? "").join(" ");
    expect(repeated(all.filter((t) => !t.html).map((t) => look(t.meta)))).toEqual([]);
  });

  it("becomes a deck with one front matter, its own variables included", () => {
    for (const t of all.filter((x) => !x.html)) {
      const deck = withFrontMatter({ title: t.meta.name, ...t.meta.look }, t.md);
      const lines = deck.split("\n");
      const end = frontMatterEnd(lines);
      const own = t.md.split("\n").slice(1, Math.max(1, frontMatterEnd(t.md.split("\n"))));
      expect(lines.slice(1, end)).toEqual([`title: ${t.meta.name}`, ...Object.entries(t.meta.look ?? {}).map(([k, v]) => `${k}: ${v}`), ...own]);
      expect(lines.slice(end + 1).join("\n")).toBe(own.length ? t.md.split("\n").slice(own.length + 2).join("\n") : t.md);
    }
  });

  it("brings its variables along when its slides are added to a deck", () => {
    const md = "---\nspeaker: Your Name\nevent: DevConf\n---\n# Hi ${speaker}\n";
    expect(appendSlides("---\ntitle: Mine\nevent: Ours\n---\n# One\n", md)).toBe("---\ntitle: Mine\nevent: Ours\nspeaker: Your Name\n---\n# One\n---\n# Hi ${speaker}\n");
    expect(appendSlides("# One\n", "# Two\n\n---\n# Three")).toBe("# One\n---\n# Two\n\n---\n# Three\n");
  });

  it("never pairs a deck style with the same heading font twice, nor uses one that doesn't exist", () => {
    const styled = all.filter((t) => t.meta.look?.style).map((t) => t.meta.look!);
    expect(styled.length).toBeGreaterThan(80);
    expect(styled.filter((l) => !(STYLES as string[]).includes(l.style))).toEqual([]);
    expect(repeated(styled.map((l) => l.headingFont))).toEqual([]);
  });
});
