// Package version of src/engine/client.ts: the WebAssembly ships next to the bundle, and the
// host's bundler (Vite, webpack, Next) serves it from the host's own origin.
import { createEngine, type SlideEngine } from "@/engine/engine";

const DEFAULT_WASM = new URL("./slide_engine_bg.wasm", import.meta.url).href;
let wasmUrl: string | undefined;

/** Serve the engine's .wasm from somewhere else (call before the first studio mounts). */
export function setWasmUrl(url: string | undefined) {
  wasmUrl = url;
}

let pending: Promise<SlideEngine> | null = null;

/** Load the engine once per page; later calls share the same instance. */
export function loadEngine(): Promise<SlideEngine> {
  pending ??= import("@/engine/wasm/pkg/slide_engine").then(async (b) => {
    await b.default({ module_or_path: wasmUrl ?? DEFAULT_WASM });
    return createEngine(b);
  });
  pending.catch(() => (pending = null));
  return pending;
}
