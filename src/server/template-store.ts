import "server-only";
import type { TemplateStoreApi } from "@/engine/engine";
import { getServerEngine } from "@/engine/server";
import { builtinTemplates } from "@/services/templates/seed";

let store: Promise<TemplateStoreApi> | null = null;

/**
 * Per-instance Wasm template store, seeded with the built-in catalog.
 * Writes live as long as the function instance; plug a durable adapter
 * (Cloudflare KV / R2 storing `store.snapshot()` bytes) here for persistence.
 */
export function serverTemplateStore(): Promise<TemplateStoreApi> {
  store ??= getServerEngine().then(async (engine) => {
    const created = engine.createStore();
    created.loadMany(await builtinTemplates());
    return created;
  });
  store.catch(() => (store = null));
  return store;
}
