"use client";

import { createContext, useContext, useEffect, useMemo } from "react";
import { assetCandidates, isRepoImage } from "@/domain/deck/assets";
import { useRepoHost } from "@/stores/repo-host";
import { fileKey, splitKey, useWorkspace } from "@/stores/workspace";

const DeckFile = createContext<string | null>(null);

/** The file (`repo::path`) whose slides are inside, when it isn't the open deck: image paths are relative to it. */
export const DeckFileProvider = DeckFile.Provider;

/** The address to show for an image reference: repository paths become the file's content. */
export function useAsset(ref: string | undefined): string {
  const own = useContext(DeckFile);
  const active = useWorkspace((s) => s.activeKey);
  const host = useRepoHost((s) => s.host);
  const deck = own ?? active;
  const keys = useMemo(() => {
    if (!isRepoImage(ref) || !deck) return [];
    const { repo, path } = splitKey(deck);
    return assetCandidates(path, ref).map((p) => fileKey(repo, p));
  }, [deck, ref]);
  const loaded = useWorkspace((s) => {
    for (const k of keys) if (s.files[k]?.startsWith("data:")) return s.files[k];
    return "";
  });
  const known = useWorkspace((s) => (loaded ? "" : keys.find((k) => s.paths[splitKey(k).repo]?.includes(splitKey(k).path)) ?? ""));
  useEffect(() => {
    if (known) void host?.loadImage(known);
  }, [known, host]);
  if (!ref || !keys.length) return ref ?? "";
  return loaded || (host ? "" : ref);
}
