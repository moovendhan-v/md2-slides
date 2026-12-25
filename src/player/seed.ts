import { seedLogos } from "@/components/slide/arch-logos";
import { seedMermaid } from "@/components/slide/mermaid-render";
import { assetCandidates } from "@/domain/deck/assets";
import type { SharePayload } from "@/domain/share/payload";
import { fileKey, useWorkspace } from "@/stores/workspace";

const REPO = "share";

/** Make a shared deck the open one, with the files and images it came with. */
export function seedDeck(payload: SharePayload) {
  const key = fileKey(REPO, payload.path);
  const images: string[] = [];
  const files: Record<string, string> = {};
  for (const [p, text] of Object.entries(payload.files ?? {})) files[fileKey(REPO, p)] = text;
  for (const [ref, dataUrl] of Object.entries(payload.assets ?? {})) {
    // Where `useAsset` looks first for this reference.
    const path = assetCandidates(payload.path, ref)[0];
    files[fileKey(REPO, path)] = dataUrl;
    images.push(path);
  }
  files[key] = payload.md;
  seedMermaid(payload.svg);
  seedLogos(payload.logos);
  useWorkspace.setState({
    files,
    orig: files,
    paths: { [REPO]: [payload.path, ...Object.keys(payload.files ?? {}), ...images] },
    activeKey: key,
  });
}
