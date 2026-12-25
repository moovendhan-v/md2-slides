"use client";

/* eslint-disable @next/next/no-img-element -- pictures from the repository, as data URLs */
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useDeck } from "@/app-shell/deck-context";
import { Icon } from "@/components/common/icon";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { relativeRef } from "@/domain/deck/assets";
import { archOrigin, diagramsIn, type Diagram } from "@/domain/deck/md2arch";
import { addImageToSlide, imageSize } from "@/domain/source/directives";
import { frontMatterEnd } from "@/domain/source/frontmatter";
import { useBlockActions } from "@/hooks/use-block-actions";
import { useDeckActions } from "@/hooks/use-deck-actions";
import { queryKeys, useRepoTree } from "@/hooks/use-queries";
import { useEditor } from "@/stores/editor";
import { useRepoHost } from "@/stores/repo-host";
import { useUi } from "@/stores/ui";
import { fileKey, useWorkspace } from "@/stores/workspace";

const SHOWN = 30;

function Card({ repo, diagram, onPick }: { repo: string; diagram: Diagram; onPick: (size: { width: number; height: number }) => void }) {
  const key = fileKey(repo, diagram.picture);
  const src = useWorkspace((s) => s.files[key]);
  const host = useRepoHost((s) => s.host);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => void host?.loadImage(key), [host, key]);
  return (
    <button type="button" title={diagram.picture} onClick={() => onPick(size)} className="overflow-hidden rounded-lg border border-border text-left outline-none hover:border-ring focus-visible:ring-2 focus-visible:ring-ring">
      <span className="grid h-32 place-items-center border-b border-border bg-white p-2">
        {src ? <img src={src} alt="" className="max-h-28 max-w-full object-contain" onLoad={(e) => setSize({ width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight })} /> : <Icon name="image" className="text-2xl text-zinc-300" />}
      </span>
      <span className="block truncate px-3 pt-2 text-[13px] font-medium">{diagram.name}</span>
      <span className="block truncate px-3 pb-2 text-[11px] text-muted-foreground">{diagram.workspace}</span>
    </button>
  );
}

function Diagrams({ onClose }: { onClose: () => void }) {
  const { repo: id, path, src, source, deck, current } = useDeck();
  const repo = useWorkspace((s) => s.repos.find((r) => r.id === id));
  const paths = useWorkspace((s) => s.paths[id]);
  const qc = useQueryClient();
  // One that was saved in md2arch a moment ago should be there.
  useEffect(() => void qc.invalidateQueries({ queryKey: queryKeys.tree(id, repo?.branch ?? "") }), [qc, id, repo?.branch]);
  const tree = useRepoTree(repo);
  const actions = useDeckActions();
  const blocks = useBlockActions();
  const [q, setQ] = useState("");
  const all = useMemo(() => diagramsIn(paths ?? []), [paths]);
  const found = all.filter((d) => `${d.name} ${d.picture}`.toLowerCase().includes(q.trim().toLowerCase()));

  const insert = (d: Diagram, { width, height }: { width: number; height: number }) => {
    const { curLine, insertInto, set } = useEditor.getState();
    const image = { ref: encodeURI(relativeRef(path, d.picture)).replace(/[()]/g, (c) => (c === "(" ? "%28" : "%29")), size: imageSize(width, height), alt: d.name };
    const md = `![${image.alt}](${image.ref})${image.size}`;
    onClose();
    if (insertInto) {
      set({ insertInto: null });
      blocks.insert(insertInto.line, md, insertInto.after);
    } else if (curLine <= frontMatterEnd(src.split("\n")) && deck.slides.length) {
      // A deck opens with the caret in its settings, where an image would break them.
      const slide = deck.slides[current] ?? deck.slides[0];
      if (slide.imported) return void toast.error(`This slide comes from ${slide.imported}. Open that file to change it.`);
      useWorkspace.getState().setSource(addImageToSlide(src, source, slide.sourceIndex ?? current, [image]));
    } else actions.insertAtCursor(md);
    toast.success(`Added ${d.name}`, { description: "Changes saved in md2arch show the next time this deck loads." });
  };

  if (!repo) return <p className="py-8 text-center text-sm text-muted-foreground">Open a deck from a repository first. Diagrams come from the same repository.</p>;
  return (
    <>
      {all.length > 6 && <Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${all.length} diagrams…`} aria-label="Search diagrams" className="h-9 text-[13px]" />}
      {!paths && <p className="py-8 text-center text-sm text-muted-foreground">{tree.isError ? tree.error.message : "Loading files…"}</p>}
      {paths && !all.length && (
        <div className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-[13px] text-muted-foreground">
          <p className="font-medium text-foreground">No diagrams in this repository yet</p>
          <p className="mt-1">Draw one in md2arch and save it to {id}, with “pictures” switched on.</p>
        </div>
      )}
      {all.length > 0 && !found.length && <p className="py-8 text-center text-sm text-muted-foreground">No diagram matches.</p>}
      <div role="group" aria-label="Diagrams" className="grid min-h-0 flex-1 grid-cols-2 gap-3 overflow-y-auto p-0.5 sm:grid-cols-3">
        {found.slice(0, SHOWN).map((d) => <Card key={d.picture} repo={id} diagram={d} onPick={(size) => insert(d, size)} />)}
      </div>
      {found.length > SHOWN && <p className="text-xs text-muted-foreground">{found.length - SHOWN} more. Search to find them.</p>}
      <a href={`${archOrigin(location)}/`} target="_blank" rel="noopener" className="flex items-center gap-1.5 self-start text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">
        Open md2arch <Icon name="arrow-square-out" />
      </a>
    </>
  );
}

/** Choose a diagram made in md2arch, from the deck's own repository. */
export function DiagramDialog() {
  const open = useUi((s) => s.modal === "diagram");
  const closeModal = useUi((s) => s.closeModal);
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (o) return;
        useEditor.getState().set({ insertInto: null });
        closeModal();
      }}
    >
      <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Insert a diagram</DialogTitle>
          <DialogDescription>Made in md2arch and kept in this deck&apos;s repository.</DialogDescription>
        </DialogHeader>
        {open && <Diagrams onClose={closeModal} />}
      </DialogContent>
    </Dialog>
  );
}
