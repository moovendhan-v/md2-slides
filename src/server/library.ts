import "server-only";
import { CODE_TEMPLATES, BLOCK_SNIPPETS, SEED_TEMPLATES } from "@/data";
import { loadCommunity } from "@/data/community";
import { createLibrary, libraryItems, type Library } from "@/domain/search/library";

let library: Promise<Library> | null = null;

/** The search over all decks, layouts and blocks, built once per instance. */
export function serverLibrary(): Promise<Library> {
  library ??= loadCommunity().then((community) => createLibrary(libraryItems({ templates: [...SEED_TEMPLATES, ...community], layouts: CODE_TEMPLATES, blocks: BLOCK_SNIPPETS })));
  library.catch(() => (library = null));
  return library;
}
