#!/usr/bin/env node
/**
 * Decides whether a package needs a release: builds it and compares the result with what is
 * published. Used by .github/workflows/publish.yml on every push to main.
 *
 *   node scripts/release.mjs mcp|react|vscode
 *
 * Unchanged: prints "up to date". Changed: sets the next version in the package's package.json
 * (the published one plus a patch, or the version in the repo when that is higher) and outputs it
 * as `version` for the workflow. Nothing is published or committed here.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const TARGETS = {
  mcp: { dir: "packages/mcp", build: ["packages/mcp/build.mjs"] },
  react: { dir: "packages/react", build: ["packages/react/build.mjs"] },
  vscode: { dir: "vscode-extension" }, // vsce runs its build
};

const target = TARGETS[process.argv[2]];
if (!target) {
  console.error("Usage: node scripts/release.mjs mcp|react|vscode");
  process.exit(1);
}
const vscode = process.argv[2] === "vscode";
const dir = join(root, target.dir);
const manifest = join(dir, "package.json");
const original = readFileSync(manifest, "utf8");
const pkg = JSON.parse(original);
const tmp = mkdtempSync(join(tmpdir(), "m2s-release-"));
const run = (cmd, args, cwd = root) => execFileSync(cmd, args, { cwd, stdio: ["ignore", "ignore", "inherit"] });
const setVersion = (v) => writeFileSync(manifest, original.replace(/("version":\s*")[^"]+/, `$1${v}`));

const parts = (v) => v.split("-")[0].split(".").map(Number);
const newer = (a, b) => {
  const [x, y] = [parts(a), parts(b)];
  const i = x.findIndex((n, k) => n !== y[k]);
  return i >= 0 && x[i] > y[i];
};
const patch = (v) => parts(v).map((n, i) => (i === 2 ? n + 1 : n)).join(".");

async function get(url, init) {
  const res = await fetch(url, init);
  if (!res.ok && res.status !== 404) throw new Error(`${url} answered ${res.status}`);
  return res.ok ? res : null;
}

/** The newest published version and where to download it, or null when never published. */
async function published() {
  if (!vscode) {
    const res = await get(`https://registry.npmjs.org/${pkg.name.replace("/", "%2f")}`);
    if (!res) return null;
    const info = await res.json();
    const version = info["dist-tags"].latest;
    return { version, url: info.versions[version].dist.tarball };
  }
  const res = await get("https://marketplace.visualstudio.com/_apis/public/gallery/extensionquery", {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json;api-version=3.0-preview.1" },
    body: JSON.stringify({ filters: [{ criteria: [{ filterType: 7, value: `${pkg.publisher}.${pkg.name}` }] }], flags: 0x1 | 0x2 }),
  });
  if (!res) throw new Error("The VS Code Marketplace did not answer");
  const latest = (await res.json()).results[0].extensions[0]?.versions[0];
  return latest ? { version: latest.version, url: latest.files.find((f) => f.assetType.endsWith("VSIXPackage")).source } : null;
}

/** Path → content hash of every file in an unpacked package, ignoring the version number. */
function contents(base) {
  const out = new Map();
  const walk = (d) => {
    for (const name of readdirSync(d)) {
      const file = join(d, name);
      if (statSync(file).isDirectory()) walk(file);
      else {
        let data = readFileSync(file);
        const path = relative(base, file);
        if (path === "package.json") {
          const json = JSON.parse(data.toString());
          delete json.version;
          data = JSON.stringify(json);
        }
        out.set(path.toLowerCase(), createHash("sha256").update(data).digest("hex"));
      }
    }
  };
  walk(base);
  return out;
}

function unpack(archive, name) {
  const to = join(tmp, name);
  mkdirSync(to);
  if (vscode) run("unzip", ["-q", archive, "-d", to]);
  else run("tar", ["-xzf", archive, "-C", to]);
  return contents(join(to, vscode ? "extension" : "package"));
}

const live = await published();
// Build with the published version number, so that alone never counts as a change.
setVersion(live?.version ?? pkg.version);
let changed = [];
try {
  if (target.build) run("node", target.build);
  const packed = join(tmp, "packed");
  mkdirSync(packed);
  if (vscode) run("npx", ["vsce", "package", "--no-dependencies", "--skip-license", "-o", join(packed, "local.vsix")], dir);
  else run("npm", ["pack", "--ignore-scripts", "--pack-destination", packed], dir);
  const now = unpack(join(packed, readdirSync(packed)[0]), "new");
  if (live) {
    const archive = join(tmp, "published");
    writeFileSync(archive, Buffer.from(await (await get(live.url)).arrayBuffer()));
    const before = unpack(archive, "old");
    changed = [...new Set([...before.keys(), ...now.keys()])].filter((f) => before.get(f) !== now.get(f));
  } else changed = [...now.keys()];
} finally {
  writeFileSync(manifest, original);
}

if (!changed.length) {
  console.log(`${pkg.name} ${live.version} is up to date`);
} else {
  const version = !live || newer(pkg.version, live.version) ? pkg.version : patch(live.version);
  setVersion(version);
  console.log(`${pkg.name}: ${live?.version ?? "never published"} → ${version} (${changed.length} files changed, e.g. ${changed.slice(0, 5).join(", ")})`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `version=${version}\n`);
}
