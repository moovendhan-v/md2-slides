"use client";

import { stripComments } from "@/domain/source/comments";
import { useMemo } from "react";
import { toast } from "sonner";
import { buildPdf } from "@/features/export/pdf-exporter";
import { saveBlob } from "@/features/export/save-blob";
import { isDocument } from "@/services/git/slides-of-documents";
import type { Repo } from "@/services/git/types";
import type { TemplateRecord } from "@/engine/types";
import { diagramRef, diagramsIn } from "@/domain/deck/md2arch";
import { imageSize } from "@/domain/source/directives";
import { useRepoHost } from "@/stores/repo-host";
import { diagramDeck } from "@/domain/source/diagram-deck";
import { applyKit } from "@/domain/brand/kit";
import { readBrandKit } from "@/features/brand/use-brand-kit";
import { stripFrontMatter, withFrontMatter } from "@/domain/source/frontmatter";
import { useDeck } from "@/app-shell/deck-context";
import { useEditor } from "@/stores/editor";
import { useContribute } from "@/stores/contribute";
import { useUi } from "@/stores/ui";
import { fileKey, selectChanged, splitKey, useWorkspace } from "@/stores/workspace";
import { useQueryClient } from "@tanstack/react-query";
import { useServices } from "@/app-shell/services";
import { ensureFile, queryKeys, useSaveTemplate } from "./use-queries";

const LOOK_KEYS = ["theme", "mode", "accent", "bg", "glass", "font", "radius", "density"];

const BLANK = { id: "untitled", name: "Untitled deck", look: {}, md: "^ Kicker\n# Untitled deck\nStart typing. Type / on an empty line to insert a block." };

/** The size of a picture, or zeros when it can't be shown. */
const measure = (src: string | undefined) =>
  new Promise<{ width: number; height: number }>((done) => {
    const img = new Image();
    img.onload = () => done({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => done({ width: 0, height: 0 });
    img.src = src ?? "data:,";
  });

/** File-level actions: open, create from template, save as template, export. */
export function useFileActions() {
  const active = useDeck();
  const saveTemplate = useSaveTemplate();
  const qc = useQueryClient();
  const { git } = useServices();
  return useMemo(() => {
    const ui = useUi.getState;
    /** Repo new decks go into: the open file's repo, else the repo being browsed. */
    const targetRepo = () => active.repo || ui().repoView || useWorkspace.getState().repos[0]?.id || "";
    const openFile = async (key: string) => {
      const { repo: repoId, path } = splitKey(key);
      const repo = useWorkspace.getState().repos.find((r) => r.id === repoId);
      if (repo && useWorkspace.getState().files[key] == null) {
        const t = toast.loading(`Opening ${path}…`);
        try {
          await ensureFile(qc, git, repo, path);
          toast.dismiss(t);
        } catch (e) {
          toast.error(`Could not open ${path}: ${(e as Error).message}`, { id: t });
          return;
        }
      }
      useWorkspace.getState().openFile(key);
      useEditor.getState().set({ curLine: 0, pick: null, jump: { line: 0, nonce: Date.now() } });
      ui().set({ view: "editor", pane: "editor", modal: null, sidebarOpen: false });
      if (isDocument(repoId, path)) toast(`These are the slides in ${path}. The rest of the file stays as it is.`, { id: "document" });
    };

    const createFromTemplate = async (t: Pick<TemplateRecord, "id" | "name" | "md" | "look">, into?: string) => {
      const look = Object.fromEntries(Object.entries(t.look ?? {}).map(([k, v]) => [k === "palette" ? "theme" : k, v]));
      const content = `${withFrontMatter({ title: t.name, ...look }, t.md)}\n`;
      const repo = into ?? targetRepo();
      if (!repo) return toast.error("Connect a repository first");
      // A kit that can't be read must not stop the deck from being created.
      const kit = await readBrandKit(repo).catch(() => null);
      const key = useWorkspace.getState().createFile(repo, `decks/${t.id}`, kit?.auto ? applyKit(content, kit, "decks/new.md") : content);
      void openFile(key);
      toast(`Created ${key.split("::")[1]} from “${t.name}”`);
    };

    return {
      openFile,
      createFromTemplate,
      /** A diagram from the playground, as a new deck. */
      createFromDiagram: (name: string, code: string) => createFromTemplate(diagramDeck(name, code)),
      newDeck: () => createFromTemplate(BLANK),
      /** A new deck in a repository, which may start with a picture from it. */
      newDeckIn: async (repo: Repo, picture?: string) => {
        // So that the new file doesn't take the name of one that is there.
        const { paths } = await qc.fetchQuery({ queryKey: queryKeys.tree(repo.id, repo.branch), queryFn: () => git.listPaths(repo.id, repo.branch) });
        useWorkspace.getState().setPaths(repo.id, paths);
        if (!picture) return createFromTemplate(BLANK, repo.id);
        const diagram = diagramsIn(paths).find((d) => d.picture === picture);
        if (!diagram) throw new Error(`${picture} is not in ${repo.id}`);
        const key = fileKey(repo.id, picture);
        await useRepoHost.getState().host?.loadImage(key);
        const { width, height } = await measure(useWorkspace.getState().files[key]);
        const id = diagram.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "diagram";
        return createFromTemplate({ id, name: diagram.name, look: {}, md: `# ${diagram.name}\n\n![${diagram.name}](${diagramRef("decks/new.md", diagram)})${imageSize(width, height)}` }, repo.id);
      },
      saveAsTemplate: async () => {
        const m = active.deck.meta;
        const look: TemplateRecord["look"] = {};
        LOOK_KEYS.forEach((k) => m[k] != null && (look[k === "theme" ? "palette" : k] = k === "glass" ? m[k] === "true" : m[k]));
        const t: TemplateRecord = { id: `mine-${Date.now()}`, name: m.title || active.path.split("/").pop() || "My deck", cat: "Engineering", author: "You", md: stripFrontMatter(stripComments(active.src)), stars: 0, community: true, look };
        await saveTemplate.mutateAsync(t);
        ui().set({ view: "templates", modal: null });
        toast("Saved to your templates");
      },
      /** Open "Submit to community" for the open deck. */
      submitToCommunity: () => {
        if (!active.src.trim()) return toast.error("Open a deck first");
        useContribute.getState().open({ name: active.deck.meta.title || active.path.split("/").pop()?.replace(/\.md$/i, "") || "My deck", md: stripComments(active.src) });
      },
      download: () => {
        const blob = new Blob([stripComments(active.src)], { type: "text/markdown" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = active.path.split("/").pop() || "deck.md";
        a.click();
        URL.revokeObjectURL(a.href);
        ui().closeModal();
        toast(`Downloaded ${a.download}`);
      },
      exportPdf: () => {
        const name = (active.path.split("/").pop() ?? "deck").replace(/\.md$/, "") || "deck";
        toast.promise(buildPdf().then((blob) => saveBlob(blob, `${name}.pdf`)), {
          loading: "Building PDF…",
          success: `Downloaded ${name}.pdf`,
          error: (e: Error) => `PDF export failed: ${e.message}`,
        });
      },
      changedKeys: () => selectChanged(useWorkspace.getState()),
    };
  }, [active, saveTemplate, qc, git]);
}
