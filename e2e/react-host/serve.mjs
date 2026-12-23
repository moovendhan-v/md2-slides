/** A small page using the built React package the way a customer's app does, for the screen tests. */
import { createReadStream, existsSync, mkdtempSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const here = fileURLToPath(new URL(".", import.meta.url));
const pkg = join(here, "../../packages/react/dist");
if (!existsSync(join(pkg, "index.js"))) throw new Error("Build the package first: npm run react:build");

const out = mkdtempSync(join(tmpdir(), "md2slides-react-host-"));
await esbuild.build({
  entryPoints: [join(here, "main.tsx")],
  outdir: out,
  bundle: true,
  splitting: true,
  format: "esm",
  jsx: "automatic",
  alias: { "@cybertechmind/md2slides-react": pkg },
  external: ["*.woff2", "*.wasm"],
  define: { "process.env.NODE_ENV": '"production"' },
  loader: { ".woff2": "file", ".woff": "file", ".ttf": "file" },
  logLevel: "error",
});

// The host brings the font, so the pictures don't depend on the machine's own.
const FONTS = {
  "/geist.woff2": join(here, "../../node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2"),
  "/geist-mono.woff2": join(here, "../../node_modules/@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2"),
};
const TYPES = { ".js": "text/javascript", ".css": "text/css", ".wasm": "application/wasm", ".woff2": "font/woff2", ".html": "text/html" };
const PAGE = '<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/pkg/styles.css"><link rel="stylesheet" href="/main.css"><style>@font-face{font-family:Geist;font-weight:100 900;src:url(/geist.woff2)}@font-face{font-family:"Geist Mono";font-weight:100 900;src:url(/geist-mono.woff2)}body{margin:0;font-family:sans-serif}</style></head><body><div id="root"></div><script type="module" src="/main.js"></script></body></html>';
createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (path === "/") return res.setHeader("content-type", "text/html").end(PAGE);
  // The package's own files (WebAssembly, fonts) sit next to the bundle, as bundlers put them.
  const file = FONTS[path] ?? [join(out, path), join(pkg, path), join(pkg, path.replace(/^\/pkg/, ""))].find((f) => existsSync(f));
  if (!file) return res.writeHead(404).end();
  res.setHeader("content-type", TYPES[extname(file)] ?? "application/octet-stream");
  createReadStream(file).pipe(res);
}).listen(+process.argv[2] || 3101);
