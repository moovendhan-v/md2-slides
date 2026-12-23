import * as bindings from "./wasm/pkg/slide_engine";
import { createEngine, type SlideEngine } from "./engine";

let engine: SlideEngine | null = null;

/**
 * Instantiate the Wasm engine from the binary's bytes, or from an already compiled module (as
 * Cloudflare Workers provide it), once per process. Shared by the Next.js API routes and the
 * md2slides MCP server.
 */
export function loadNodeEngine(wasm: () => Uint8Array | WebAssembly.Module): SlideEngine {
  if (!engine) {
    bindings.initSync({ module: wasm() });
    engine = createEngine(bindings);
  }
  return engine;
}
