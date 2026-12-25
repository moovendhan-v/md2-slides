import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { getCloudflareContext } from "@opennextjs/cloudflare";

let spec: string | null = null;

/**
 * The syntax spec the models follow. On Cloudflare Workers there is no filesystem, so it comes
 * from the static-assets binding; on Node (dev, tests) it is read from disk.
 */
export async function loadSpec(origin: string): Promise<string> {
  if (spec) return spec;
  try {
    const assets = (getCloudflareContext().env as { ASSETS?: { fetch: typeof fetch } }).ASSETS;
    const res = await assets?.fetch(new URL("/llms-full.txt", origin));
    if (res?.ok) return (spec = await res.text());
  } catch {
    // Not running on Workers.
  }
  return (spec = await fs.readFile(path.join(process.cwd(), "public", "llms-full.txt"), "utf8"));
}
