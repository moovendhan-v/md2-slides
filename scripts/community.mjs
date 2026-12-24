#!/usr/bin/env node
/**
 * Validate community templates and write src/data/community.generated.json (everything) and
 * src/data/community-index.generated.json (names, credits and layouts, without the decks: this is
 * what every page loads; the decks load when the templates are opened).
 *   community/templates/<id>/deck.md + meta.json  ({ name, description, category, author: { github, name? }, look?, slots? })
 *   community/templates/<id>/template.html          (optional: an HTML + Tailwind layout, used as `custom:<id>`)
 *   community/CONTRIBUTORS.json                    (people credited on the contributors wall)
 * Fails on invalid entries and on templates that nearly repeat another one. `--check` also fails if the generated files are out of date.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "./engine-node.mjs";
import { root } from "./ui-bundle.mjs";

const dir = join(root, "community/templates");
const out = join(root, "src/data/community.generated.json");
const indexOut = join(root, "src/data/community-index.generated.json");
const HANDLE = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;
const ID = /^[a-z0-9][a-z0-9-]{1,40}$/;
const BUILTIN_LAYOUTS = new Set(JSON.parse(readFileSync(join(root, "src/data/code-templates.json"), "utf8")).map((c) => c.id));
const errors = [];

const templates = readdirSync(dir, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort()
  .flatMap((id) => {
    const at = (f) => join(dir, id, f);
    const fail = (msg) => (errors.push(`community/templates/${id}: ${msg}`), []);
    if (!ID.test(id)) return fail("folder name must be lowercase letters, digits and dashes");
    if (!existsSync(at("deck.md")) || !existsSync(at("meta.json"))) return fail("needs deck.md and meta.json");
    let meta;
    try {
      meta = JSON.parse(readFileSync(at("meta.json"), "utf8"));
    } catch (e) {
      return fail(`meta.json is not valid JSON (${e.message})`);
    }
    const md = readFileSync(at("deck.md"), "utf8");
    if (!meta.name || !meta.category || !meta.description) return fail("meta.json needs name, description and category");
    if (!HANDLE.test(meta.author?.github ?? "")) return fail("meta.json author.github must be a GitHub username");
    const deck = parse(md);
    const bad = deck.problems.filter((p) => p.sev === "error");
    if (!deck.slides.length) return fail("deck.md has no slides");
    if (bad.length) return fail(`deck.md has errors: ${bad.map((p) => `line ${p.line + 1} ${p.msg}`).join("; ")}`);
    const html = existsSync(at("template.html")) ? readFileSync(at("template.html"), "utf8") : null;
    if (html != null) {
      if (BUILTIN_LAYOUTS.has(id)) return fail("a layout can't reuse a built-in layout id");
      if (/<script|on\w+=|fetch\(/i.test(html)) return fail("template.html can't contain scripts, inline handlers or fetch()");
    }
    const layout = html == null ? {} : { single: true, code: true, html, config: { id, name: meta.name, category: meta.category, author: meta.author.github, slots: meta.slots ?? [], description: meta.description } };
    return [
      {
        id: `community-${id}`,
        name: meta.name,
        description: meta.description,
        cat: meta.category,
        author: meta.author.name || meta.author.github,
        authorGithub: meta.author.github,
        md,
        stars: 0,
        community: true,
        look: meta.look ?? {},
        slides: deck.slides.length,
        ...layout,
      },
    ];
  });

/** Two templates share a name, or most of their text: every template should add something new. */
const TOO_ALIKE = 0.6;
const byName = new Map();
const seenIn = new Map();
const parts = templates.map((t) => {
  const words = `${t.md} ${t.html ?? ""}`.toLowerCase().match(/[\p{L}\p{N}-]+/gu) ?? [];
  return new Set(words.slice(3).map((_, i) => words.slice(i, i + 4).join(" ")));
});
templates.forEach((t, i) => {
  const name = t.name.toLowerCase();
  if (byName.has(name)) errors.push(`${t.id}: the name "${t.name}" is already used by ${byName.get(name)}`);
  else byName.set(name, t.id);
  const shared = new Map();
  for (const p of parts[i]) {
    const others = seenIn.get(p) ?? [];
    for (const j of others) shared.set(j, (shared.get(j) ?? 0) + 1);
    seenIn.set(p, [...others, i]);
  }
  for (const [j, n] of shared) {
    const alike = n / (parts[i].size + parts[j].size - n);
    if (alike > TOO_ALIKE) errors.push(`${t.id}: ${Math.round(alike * 100)}% the same as ${templates[j].id}`);
  }
});

const listed = JSON.parse(readFileSync(join(root, "community/CONTRIBUTORS.json"), "utf8"));
for (const c of listed) if (!HANDLE.test(c.github ?? "")) errors.push(`community/CONTRIBUTORS.json: invalid github "${c.github}"`);
const byHandle = new Map(listed.map((c) => [c.github.toLowerCase(), { categories: [], templates: 0, ...c }]));
for (const t of templates) {
  const k = t.authorGithub.toLowerCase();
  const c = byHandle.get(k) ?? { github: t.authorGithub, name: t.author, role: "Template author", templates: 0, categories: [] };
  c.templates++;
  if (t.cat && !c.categories.includes(t.cat)) c.categories.push(t.cat);
  byHandle.set(k, c);
}

if (errors.length) {
  console.error(`Community templates are invalid:\n- ${errors.join("\n- ")}`);
  process.exit(1);
}
const contributors = [...byHandle.values()];
const index = templates.map(({ md: _md, look: _look, stars: _stars, community: _community, single: _single, code: _code, ...t }) => t);
const files = [
  [out, JSON.stringify({ templates: templates.map(({ slides: _slides, ...t }) => t), contributors }, null, 2) + "\n"],
  [indexOut, JSON.stringify({ templates: index, contributors }, null, 2) + "\n"],
];
if (process.argv.includes("--check")) {
  if (files.some(([f, json]) => !existsSync(f) || readFileSync(f, "utf8") !== json)) {
    console.error("The community catalog in src/data is out of date: run `npm run community`.");
    process.exit(1);
  }
} else for (const [f, json] of files) writeFileSync(f, json);
console.log(`Community: ${templates.length} templates, ${byHandle.size} contributors.`);
