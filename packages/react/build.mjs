#!/usr/bin/env node
/**
 * Builds @cybertechmind/md2slides-react from the app's own sources (src/), like the VS Code extension:
 *   dist/index.js (+ chunks)   ESM; npm dependencies stay imports, so the host dedupes them
 *   dist/diagram.js            architecture diagrams on their own, without the slide engine
 *   dist/*.d.ts                the public types (src/public-types.ts, src/diagram-types.ts)
 *   dist/styles.css            Tailwind for the studio, scoped to .m2s-root, plus icons and KaTeX
 *   dist/*.wasm, fonts         the slide engine and fonts, served by the host's bundler
 *
 * A few app modules are swapped for package versions (stubs/): no GitHub, AI or CDN loads in a
 * host page. Usage: node packages/react/build.mjs [--dev]
 */
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import * as esbuild from "esbuild";
import { buildLayoutCss } from "./scripts/build-layout-css.mjs";

const pkg = dirname(fileURLToPath(import.meta.url));
const root = join(pkg, "../..");
const src = join(root, "src");
const out = join(pkg, "dist");
const gen = join(pkg, ".generated");
const dev = process.argv.includes("--dev");
const t0 = Date.now();

/** App modules replaced in the package, by path under src/ (without extension). */
const STUBS = {
  "components/shell/file-tree": "file-tree.tsx",
  "app-shell/services": "services.tsx",
  "services/templates/index": "templates.ts",
  "hooks/use-queries": "use-queries.ts",
  "hooks/use-file-actions": "use-file-actions.ts",
  "engine/client": "engine-client.ts",
  "features/editor/repo-image-picker": "repo-image-picker.tsx",
  "components/slide/blocks/katex-loader": "katex-loader.ts",
  "components/slide/font-loader": "font-loader.ts",
  "domain/deck/layout-runtime": "layout-runtime.ts",
  "services/local-ai/index": "local-ai.ts",
};

const stubFor = (abs) => {
  const rel = relative(src, abs).replace(/\.(tsx?|js)$/, "").replace(/\\/g, "/");
  const key = STUBS[rel] ? rel : STUBS[`${rel}/index`] ? `${rel}/index` : null;
  return key ? join(pkg, "src/stubs", STUBS[key]) : null;
};

/** Point imports of swapped modules (by `@/` alias or relative path) at the package versions. */
const stubs = {
  name: "md2slides-stubs",
  setup(build) {
    build.onResolve({ filter: /^(@\/|\.)/ }, (args) => {
      const base = args.path.startsWith("@/") ? join(src, args.path.slice(2)) : resolve(dirname(args.importer), args.path);
      const stub = stubFor(base);
      return stub && stub !== args.importer ? { path: stub } : undefined;
    });
  },
};

const deps = JSON.parse(readFileSync(join(pkg, "package.json"), "utf8"));
const external = [...Object.keys(deps.dependencies ?? {}), ...Object.keys(deps.peerDependencies ?? {})].flatMap((d) => [d, `${d}/*`]);

rmSync(out, { recursive: true, force: true });
rmSync(gen, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
mkdirSync(gen, { recursive: true });

// 1. Custom-layout styles, generated from every built-in layout (inlined into the layout frame).
const layoutCount = buildLayoutCss({ root, pkg, out: join(pkg, "src/stubs/layouts.generated.css") });

// 2. JavaScript. Chunks sit next to index.js so `new URL("./x", import.meta.url)` finds the assets.
const result = await esbuild.build({
  // Input paths below are relative to this, whichever folder the build is started from (npm publish
  // starts it in the package).
  absWorkingDir: root,
  entryPoints: { index: join(pkg, "src/index.ts"), diagram: join(pkg, "src/diagram-entry.ts") },
  outdir: out,
  entryNames: "[name]",
  chunkNames: "[name]-[hash]",
  splitting: true,
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
  jsx: "automatic",
  tsconfig: join(root, "tsconfig.json"),
  external,
  plugins: [stubs],
  loader: { ".css": "text" },
  define: { "process.env.NEXT_PUBLIC_TEMPLATE_SOURCE": '""' },
  banner: { js: '"use client";' },
  metafile: true,
  sourcemap: dev,
  minify: !dev,
  logLevel: "warning",
  logOverride: { "unsupported-directive": "silent" },
});

// The bundled app sources: Tailwind scans exactly these, so the CSS has only the classes used.
const inputs = Object.keys(result.metafile.inputs).filter((f) => /\.(tsx?|jsx?)$/.test(f) && !f.includes("node_modules"));
// The package must not reach GitHub, sign-in or AI code: fail the build if a change pulls it in.
const appOnly = inputs.filter((f) => /^src\/(services\/(git\/(?!types)|ai\/|local-ai\/(?!config|models))|features\/(ai|auth|commit|repo|repos)\/|workers\/)/.test(f));
if (appOnly.length) throw new Error(`App-only modules in the package bundle:\n${appOnly.join("\n")}`);
// Diagrams alone must stay small: no slide engine, Mermaid or studio.
const outputs = result.metafile.outputs;
const needs = (file, seen = new Set()) => {
  if (seen.has(file)) return seen;
  seen.add(file);
  for (const i of outputs[file]?.imports ?? []) if (i.kind === "import-statement") needs(i.path, seen);
  return seen;
};
const heavy = [...needs(Object.keys(outputs).find((f) => f.endsWith("/diagram.js")))].flatMap((f) => Object.keys(outputs[f]?.inputs ?? {})).filter((f) => /slide-engine|engine-client|features\/|mermaid-block|katex/.test(f));
if (heavy.length) throw new Error(`The diagram entry pulls in the studio:\n${heavy.join("\n")}`);
if (process.env.M2S_LIST_INPUTS) writeFileSync(process.env.M2S_LIST_INPUTS, inputs.join("\n"));

// 3. Studio CSS: Tailwind with md2slides' tokens, then scoped to the studio.
const globals = readFileSync(join(src, "app/globals.css"), "utf8");
const block = (sel) => Object.fromEntries([...(globals.match(new RegExp(`\\n${sel.replace(".", "\\.")} \\{([^}]*)\\}`))?.[1] ?? "").matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
const light = block(":root");
const dark = block(".dark");
const colorTokens = [...globals.matchAll(/--color-([\w-]+):\s*var\(--([\w-]+)\)/g)].map((m) => [m[1], m[2]]);
const decl = (o, prefix = "--m2s-") => Object.entries(o).map(([k, v]) => `${prefix}${k}: ${v};`).join(" ");
const css = readFileSync(join(pkg, "src/styles.css"), "utf8")
  .replace("@M2S_THEME_INLINE@", colorTokens.map(([name, token]) => `--color-${name}: var(--${token}, var(--m2s-${token}));`).join("\n  "))
  .replace("@M2S_LIGHT@", decl(light))
  .replace("@M2S_DARK@", decl(dark))
  .replace("@M2S_OWN@", Object.keys(light).filter((k) => k !== "radius").map((k) => `--${k}: var(--m2s-${k});`).join(" "))
  .replace("@import \"tailwindcss/utilities.css\" layer(utilities) source(none);", `@import "tailwindcss/utilities.css" layer(utilities) source(none);\n${inputs.map((f) => `@source "${join(root, f)}";`).join("\n")}`);
writeFileSync(join(gen, "studio.css"), css);
execFileSync(process.execPath, [join(root, "node_modules/@tailwindcss/cli/dist/index.mjs"), "-i", join(gen, "studio.css"), "-o", join(gen, "studio.out.css")], { cwd: pkg, stdio: ["ignore", "ignore", "inherit"] });

/** Wrap the body of each `@layer <name> {…}` in `@scope (.m2s-root) {…}`. */
function scopeLayers(text, names) {
  let outText = "";
  let i = 0;
  const re = new RegExp(`@layer (${names.join("|")})\\s*\\{`, "g");
  for (let m; (m = re.exec(text)); ) {
    const open = m.index + m[0].length;
    let depth = 1;
    let j = open;
    let quote = "";
    for (; j < text.length && depth; j++) {
      const c = text[j];
      if (c === "\\") j++; // escaped character, in a string or a selector (.content-\[\'x\'\])
      else if (quote) {
        if (c === quote) quote = "";
      } else if (c === '"' || c === "'") quote = c;
      else if (c === "{") depth++;
      else if (c === "}") depth--;
    }
    outText += text.slice(i, open) + "@scope (.m2s-root) {" + text.slice(open, j - 1) + "}}";
    i = j;
    re.lastIndex = j;
  }
  return outText + text.slice(i);
}
if (!/\.flex\s*\{/.test(readFileSync(join(gen, "studio.out.css"), "utf8"))) throw new Error("Tailwind found no classes in the bundled sources");
writeFileSync(join(gen, "studio.scoped.css"), scopeLayers(readFileSync(join(gen, "studio.out.css"), "utf8"), ["base", "utilities"]));

// Icons (class-based, so harmless outside the studio), KaTeX, motion and the studio styles.
writeFileSync(
  join(gen, "entry.css"),
  ['@import "@phosphor-icons/web/regular/style.css";', '@import "katex/dist/katex.min.css";', `@import "${join(src, "styles/motion.css")}";`, '@import "./studio.scoped.css";'].join("\n"),
);
await esbuild.build({
  entryPoints: [join(gen, "entry.css")],
  outfile: join(out, "styles.css"),
  bundle: true,
  loader: { ".woff2": "file", ".woff": "empty", ".ttf": "empty", ".svg": "empty", ".eot": "empty" },
  assetNames: "fonts/[name]-[hash]",
  minify: !dev,
  logLevel: "warning",
  nodePaths: [join(root, "node_modules")],
});

// 4. Assets the JS loads by URL, next to the chunks.
// Built by `npm run wasm:build` (see scripts/build-wasm.sh).
copyFileSync(join(root, "public/wasm/slide_engine_bg.wasm"), join(out, "slide_engine_bg.wasm"));
copyFileSync(join(root, "node_modules/@phosphor-icons/web/src/regular/Phosphor.woff2"), join(out, "Phosphor.woff2"));

// 5. Types.
copyFileSync(join(pkg, "src/public-types.ts"), join(out, "index.d.ts"));
copyFileSync(join(pkg, "src/diagram-types.ts"), join(out, "diagram.d.ts"));
writeFileSync(join(out, "diagram.d.ts"), readFileSync(join(out, "diagram.d.ts"), "utf8").replace("./public-types", "./index"));

rmSync(gen, { recursive: true, force: true });
console.log(`@cybertechmind/md2slides-react built in ${Date.now() - t0} ms → ${relative(root, out)} (${inputs.length} modules, ${layoutCount} layouts)`);
