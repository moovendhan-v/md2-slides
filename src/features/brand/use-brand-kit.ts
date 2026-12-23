"use client";

import { useEffect, useMemo } from "react";
import { BRAND_PATH, parseKit, type BrandKit } from "@/domain/brand/kit";
import { useRepoHost } from "@/stores/repo-host";
import { fileKey, useWorkspace } from "@/stores/workspace";

const kitKey = (repo: string) => fileKey(repo, BRAND_PATH);
const hasKit = (repo: string) => {
  const s = useWorkspace.getState();
  return s.files[kitKey(repo)] != null || !!s.paths[repo]?.includes(BRAND_PATH);
};

/** The repository's brand kit, once. Null when it has none; throws when it can't be read. */
export async function readBrandKit(repo: string): Promise<BrandKit | null> {
  if (!repo || !hasKit(repo)) return null;
  const text = await useRepoHost.getState().host?.readText(kitKey(repo));
  return text ? parseKit(text) : null;
}

/** The repository's brand kit, kept up to date. */
export function useBrandKit(repo: string): BrandKit | null {
  const text = useWorkspace((s) => (repo ? s.files[kitKey(repo)] : undefined));
  const listed = useWorkspace((s) => !!repo && !!s.paths[repo]?.includes(BRAND_PATH));
  const host = useRepoHost((s) => s.host);
  useEffect(() => {
    if (listed && text == null) host?.readText(kitKey(repo)).catch(() => undefined);
  }, [listed, text, host, repo]);
  return useMemo(() => (text ? parseKit(text) : null), [text]);
}
