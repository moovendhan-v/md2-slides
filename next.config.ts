import path from "node:path";
import type { NextConfig } from "next";

// Commit of this build, named in crash reports (Cloudflare and GitHub each have their own variable).
const commit = process.env.WORKERS_CI_COMMIT_SHA || process.env.GITHUB_SHA || "dev";

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_VERSION: commit.slice(0, 7) },
  output: "standalone",
  // Ship the Wasm engine and the syntax spec with the server functions that read them from disk.
  outputFileTracingIncludes: {
    "/api/**/*": ["./public/wasm/slide_engine_bg.wasm", "./public/llms-full.txt"],
  },
  webpack(config, { isServer, webpack }) {
    // pptxgenjs references `node:fs`/`node:https` (Node-only paths it maps to `false` for browsers);
    // drop the `node:` scheme so webpack applies that mapping instead of failing on it.
    if (!isServer) {
      config.plugins.push(
        new webpack.NormalModuleReplacementPlugin(/^node:(fs|https)$/, (r: { request: string }) => {
          r.request = r.request.slice("node:".length);
        }),
      );
    }
    // Browser-only libraries (PDF export, Mermaid diagrams, in-browser AI): keep them out of the
    // server (Worker) bundle, which Cloudflare caps in size. They are only loaded from effects
    // and event handlers, never while rendering on the server.
    if (isServer) {
      // The engine binary as a module for Cloudflare Workers (see src/engine/server.ts). An absolute
      // path, because OpenNext bundles the server code from another folder.
      config.plugins.push(
        new webpack.DefinePlugin({
          __ENGINE_WASM_MODULE__: JSON.stringify(`${path.resolve("public/wasm/slide_engine_bg.wasm")}?module`),
        }),
      );
      const browserOnly = ["jspdf", "pptxgenjs", "modern-screenshot", "mermaid", "@mlc-ai/web-llm"];
      config.resolve.alias = { ...config.resolve.alias, ...Object.fromEntries(browserOnly.map((m) => [m, false])) };
    }
    return config;
  },
  async headers() {
    return [
      {
        source: "/wasm/:file*",
        headers: [
          { key: "Content-Type", value: "application/wasm" },
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
    ];
  },
};

export default nextConfig;
