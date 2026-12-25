"use client";

import { useEffect, useState } from "react";
import { useDeck } from "@/app-shell/deck-context";
import { assetCandidates } from "@/domain/deck/assets";
import { stripComments } from "@/domain/source/comments";
import { stripNotes } from "@/domain/source/notes";
import { dataUses } from "@/domain/deck/csv";
import { resolveRelative } from "@/domain/deck/queries";
import { encodeShare, linkHealth } from "@/domain/share/codec";
import { collectAssets, collectDataFiles, collectImports, expiresAt, relativeImages, type SharePayload } from "@/domain/share/payload";
import type { ShareSettings } from "@/stores/session";
import { useRepoHost } from "@/stores/repo-host";
import { fileKey, useWorkspace } from "@/stores/workspace";

export interface ShareLink {
  url: string;
  bytes: number;
  health: ReturnType<typeof linkHealth>;
  /** Relative images that exist only in the repo and were not bundled. */
  missingImages: string[];
  payload: SharePayload;
}

/** Load the deck's images from its repository: ones on slides nobody opened yet are missing until then. */
export async function loadDeckImages(deck: { src: string; path: string; repo: string }) {
  const host = useRepoHost.getState().host;
  if (!host) return;
  const paths = useWorkspace.getState().paths[deck.repo] ?? [];
  await Promise.all(
    relativeImages(deck.src).map((ref) => {
      const path = assetCandidates(deck.path, ref).find((p) => paths.includes(p));
      return path && host.loadImage(fileKey(deck.repo, path));
    }),
  );
}

/** Load the files its charts are made from. */
async function loadDeckData(deck: { src: string; path: string; repo: string }) {
  const load = useRepoHost.getState().loadData;
  if (load) await Promise.all(dataUses(deck.src, deck.path).map((u) => load(deck.repo, u.candidates)));
}

/** Build the payload for the active deck, with the files and images it uses. */
export async function buildPayload(open: { src: string; path: string; repo: string }, s: ShareSettings, now = Date.now()): Promise<SharePayload> {
  // Left out of the text itself: a link carries the whole of it, whatever the viewer shows.
  const clean = (md: string) => stripComments(s.notes ? md : stripNotes(md));
  const deck = { ...open, src: clean(open.src) };
  await Promise.all([loadDeckImages(deck), loadDeckData(deck)]);
  const files = useWorkspace.getState().files;
  const slides = new Set<string>();
  const imports = collectImports(
    deck.src,
    (ref, kind) => {
      if (kind === "import") return ref.replace(/^\.?\//, "");
      const path = resolveRelative(deck.path, ref);
      slides.add(path);
      return path;
    },
    (p) => files[fileKey(deck.repo, p)],
  );
  for (const p of Object.keys(imports)) if (/\.md$/i.test(p)) imports[p] = slides.has(p) ? clean(imports[p]) : stripComments(imports[p]);
  Object.assign(imports, collectDataFiles(deck.src, deck.path, imports, (p) => files[fileKey(deck.repo, p)]));
  const assets = collectAssets(
    deck.src,
    deck.path,
    (p) => files[fileKey(deck.repo, p)],
  );
  const name = (deck.path.split("/").pop() ?? "deck").replace(/\.md$/, "");
  return {
    v: 1,
    md: deck.src,
    ...(Object.keys(imports).length ? { files: imports } : {}),
    ...(Object.keys(assets).length ? { assets } : {}),
    path: deck.path,
    name,
    created: now,
    expires: expiresAt(s.exp, now),
    opts: { notes: s.notes, download: s.download, present: s.present },
  };
}

/**
 * The view-only link for the active deck, re-encoded when the deck or the
 * options change. Everything happens in the browser: the deck is compressed
 * (and encrypted when a password is set) into the URL fragment.
 */
export function useShareLink(settings: ShareSettings, password: string, enabled: boolean): ShareLink | null {
  const { src, path, repo } = useDeck();
  const [made, setMade] = useState<{ link: ShareLink; settings: ShareSettings; password: string } | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const t = setTimeout(async () => {
      const payload = await buildPayload({ src, path, repo }, settings);
      const encoded = await encodeShare(payload, password || undefined);
      const url = `${location.origin}/v#${encoded}`;
      if (alive) setMade({ link: { url, bytes: url.length, health: linkHealth(url), missingImages: relativeImages(src).filter((r) => !payload.assets?.[r]), payload }, settings, password });
    }, 150);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [src, path, repo, settings, password, enabled]);
  // Not the one from before a change: it would still hold the notes, or have no password.
  return made && made.settings === settings && made.password === password ? made.link : null;
}
