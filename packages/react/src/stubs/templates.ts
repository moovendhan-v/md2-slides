// Package version of src/services/templates/index.ts: templates stay in this browser's Wasm
// store (there is no md2slides server route in a host page).
import { del, get, set } from "idb-keyval";
import { migrateAsync } from "@/lib/storage";
import type { SlideEngine } from "@/engine/engine";
import type { TemplateRepository } from "@/services/templates/types";
import { WasmTemplateRepository, type SnapshotStorage } from "@/services/templates/wasm-repository";

export type { TemplateRepository } from "@/services/templates/types";

const KEY = "md2slides:templates:v1";
const LEGACY_KEY = "slidewise:templates:v1";

export const indexedDbStorage: SnapshotStorage = {
  load: () => migrateAsync<Uint8Array>(KEY, LEGACY_KEY, { get, set, del }),
  save: (bytes) => set(KEY, bytes),
};

export function createTemplateRepository(engine: SlideEngine): TemplateRepository {
  return new WasmTemplateRepository(engine, typeof indexedDB === "undefined" ? undefined : indexedDbStorage);
}
