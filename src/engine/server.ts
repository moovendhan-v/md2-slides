import "server-only";
import fs from "node:fs";
import path from "node:path";
import type { SlideEngine } from "./engine";
import { loadNodeEngine } from "./node";

/** Absolute path of the engine binary plus `?module`, set at build time in next.config.ts. */
declare const __ENGINE_WASM_MODULE__: string;

let loading: Promise<SlideEngine> | null = null;

/**
 * The engine inside server runtimes, loaded once per instance and reused across invocations.
 *
 * Cloudflare Workers can't compile WebAssembly at runtime and have no project files on disk, so
 * there the binary is imported as a module, which wrangler compiles into the Worker when it
 * bundles it. Webpack leaves that import alone. Under Node (`next start`, tests) it is read from
 * disk; `outputFileTracingIncludes` in next.config.ts ships the file with the function bundle.
 */
export function getServerEngine(): Promise<SlideEngine> {
  loading ??= (async () => {
    if (typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers") {
      const { default: module } = (await import(/* webpackIgnore: true */ __ENGINE_WASM_MODULE__)) as {
        default: WebAssembly.Module;
      };
      return loadNodeEngine(() => module);
    }
    return loadNodeEngine(() => fs.readFileSync(path.join(process.cwd(), "public", "wasm", "slide_engine_bg.wasm")));
  })();
  loading.catch(() => (loading = null));
  return loading;
}
