/**
 * md2slides' custom layouts are HTML styled with Tailwind, which the app generates in the slide
 * frame with the Tailwind Play CDN script. Hosts with a CSP run no third-party script, so the
 * package generates the CSS for every built-in layout ahead of time; its frame runs no script.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export function buildLayoutCss({ root, pkg, out }) {
  const data = join(root, "src/data");
  const read = (name) => JSON.parse(readFileSync(join(data, name), "utf8"));
  const layouts = [...read("code-templates.json"), ...read("community.generated.json").templates].map((t) => t.html ?? "").filter(Boolean);
  // Inside the repo, so `@import "tailwindcss"` resolves from its node_modules.
  const work = join(pkg, ".layout-build");
  rmSync(work, { recursive: true, force: true });
  mkdirSync(work);
  try {
    writeFileSync(join(work, "layouts.html"), layouts.join("\n"));
    // The theme the app hands the Play CDN (`tailwind.config` in src/domain/deck/custom-layout.ts).
    const colors = ["accent", "fg", "muted", "bg", "panel", "rule", "chip"].map((c) => `  --color-${c}: var(--${c});`).join("\n");
    writeFileSync(
      join(work, "input.css"),
      `@import "tailwindcss" source(none);\n@source "./layouts.html";\n@custom-variant dark (&:where(.dark, .dark *));\n` +
        `@theme inline {\n${colors}\n  --font-head: var(--head);\n  --font-body: var(--body);\n  --font-mono: var(--mono);\n}\n`,
    );
    execFileSync(process.execPath, [join(root, "node_modules/@tailwindcss/cli/dist/index.mjs"), "-i", join(work, "input.css"), "-o", out, "--minify"], { cwd: work, stdio: ["ignore", "ignore", "inherit"] });
    return layouts.length;
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}
