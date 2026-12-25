"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ToggleRow } from "@/components/common/controls";
import { Icon } from "@/components/common/icon";
import { SlideView } from "@/components/slide/slide-view";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useDeck } from "@/app-shell/deck-context";
import { deckOptions, buildLook, thumbLook } from "@/domain/deck/look";
import { paginate } from "@/domain/deck/paginate";
import { useEngine } from "@/engine/provider";
import { useBrandKit } from "@/features/brand/use-brand-kit";
import { cn } from "@/lib/utils";
import { useImport } from "@/stores/import";
import { useUi } from "@/stores/ui";
import { useWorkspace } from "@/stores/workspace";
import { isShowable, openPresentation, pictureKey, type OpenedPresentation } from "./open-presentation";
import { slug, useImportDeck } from "./use-import-deck";

/** Turn a PowerPoint file into a deck: choose it, look at the result, create it. */
export function ImportDialog() {
  const open = useUi((s) => s.modal === "import");
  const close = useUi((s) => s.closeModal);
  const file = useImport((s) => s.file);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="flex max-h-[92dvh] flex-col gap-4 overflow-hidden border-border bg-background sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Import PowerPoint</DialogTitle>
          <DialogDescription>Texts, lists, tables, charts, pictures and notes become slides you can edit. The file is read in your browser and not uploaded.</DialogDescription>
        </DialogHeader>
        {open && <Steps key={file ? `${file.name}:${file.size}:${file.lastModified}` : ""} file={file} />}
      </DialogContent>
    </Dialog>
  );
}

function Steps({ file }: { file: File | null }) {
  const [opened, setOpened] = useState<OpenedPresentation | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!file) return;
    let gone = false;
    openPresentation(file).then(
      (p) => !gone && setOpened(p),
      (e: Error) => !gone && setError(e.message),
    );
    return () => void (gone = true);
  }, [file]);
  if (opened) return <Review from={opened} />;
  return <Choose error={error} reading={file && !error ? file.name : ""} />;
}

function Choose({ error, reading }: { error: string; reading: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const choose = useImport((s) => s.choose);
  if (reading)
    return (
      <div role="status" className="grid h-56 place-items-center rounded-xl border border-border">
        <span className="flex items-center gap-2.5 text-sm text-muted-foreground">
          <Icon name="circle-notch" className="animate-spin text-lg motion-reduce:animate-none" /> Reading {reading}…
        </span>
      </div>
    );
  return (
    <>
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => (e.preventDefault(), setOver(true))}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          if (e.dataTransfer.files[0]) choose(e.dataTransfer.files[0]);
        }}
        className={cn("flex h-56 flex-col items-center justify-center gap-3 rounded-xl border border-dashed text-center outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring", over ? "border-blue-500 bg-blue-500/10" : "border-input hover:border-foreground/40 hover:bg-muted/40")}
      >
        <Icon name="microsoft-powerpoint-logo" className="text-4xl text-muted-foreground" />
        <span className="text-sm font-medium">Choose a .pptx file, or drop it here</span>
        <span className="max-w-sm text-xs text-muted-foreground">From Google Slides or Keynote: download or export the presentation as PowerPoint first.</span>
      </button>
      <input ref={input} type="file" aria-label="PowerPoint file" className="hidden" accept=".pptx,.pptm,.potx,.ppsx,application/vnd.openxmlformats-officedocument.presentationml.presentation" onChange={(e) => e.target.files?.[0] && choose(e.target.files[0])} />
      {error && (
        <p role="alert" className="flex items-start gap-2 text-[13px] text-red-400">
          <Icon name="warning-circle" className="mt-0.5 text-base" /> {error}
        </p>
      )}
    </>
  );
}

/** Slides shown before "Show all": enough to judge, and quick for long presentations. */
const FIRST = 12;

function Review({ from }: { from: OpenedPresentation }) {
  const engine = useEngine();
  const { repo: activeRepo } = useDeck();
  const browsing = useUi((s) => s.repoView);
  const firstRepo = useWorkspace((s) => s.repos[0]?.id);
  const inEditor = useUi((s) => s.view === "editor");
  const repo = (inEditor && activeRepo) || browsing || activeRepo || firstRepo || "";
  const kit = useBrandKit(repo);
  const close = useUi((s) => s.closeModal);
  const [name, setName] = useState(from.name);
  const [own, setOwn] = useState<boolean | null>(null);
  const [hidden, setHidden] = useState(false);
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState("");
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const create = useImportDeck(repo);
  const colors = own ?? !kit?.auto;
  const hiddenSlides = from.presentation.slides.filter((s) => s.hidden).length;

  // The preview shows small versions of the pictures, one after the other.
  useEffect(() => {
    let gone = false;
    const wanted = new Map<string, Parameters<OpenedPresentation["picture"]>[0]>();
    from.write({ name: "", colors: true, hidden: true, image: (it) => (wanted.set(pictureKey(it), it), "") });
    void (async () => {
      const done: Record<string, string> = {};
      for (const [k, it] of wanted) {
        const small = isShowable(it) ? await from.picture(it, true) : null;
        if (gone) return;
        if (small) done[k] = small.dataUrl;
        if (Object.keys(done).length % 6 === 0) setThumbs({ ...done });
      }
      setThumbs(done);
    })();
    return () => void (gone = true);
  }, [from]);

  const { deck, look, written } = useMemo(() => {
    const out = from.write({ name, colors, hidden, image: (it) => (isShowable(it) ? (thumbs[pictureKey(it)] ?? "") : null) });
    const parsed = engine.parse(out.md);
    const options = deckOptions(parsed.meta);
    return { deck: paginate(parsed, options), look: thumbLook(buildLook(options)), written: out };
  }, [from, engine, name, colors, hidden, thumbs]);

  const noted = written.slides.filter((s) => s.notes.length).length;
  const shown = all ? deck.slides : deck.slides.slice(0, FIRST);
  const run = async () => {
    setBusy(true);
    setFailed("");
    try {
      await create(from, { name: name.trim() || from.name, colors, hidden });
      close();
    } catch (e) {
      setFailed(`Import failed: ${(e as Error).message}`);
      setBusy(false);
    }
  };

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="import-name" className="text-xs text-muted-foreground">Name</label>
        <Input id="import-name" value={name} onChange={(e) => setName(e.target.value)} className="h-9 text-[13px]" />
        <span className="truncate font-mono text-xs text-muted-foreground">decks/{slug(name)}.md</span>
      </div>
      <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label="Slides after the import">
          {shown.map((sl, i) => {
            const at = written.slides[sl.sourceIndex ?? i];
            const first = !i || (shown[i - 1].sourceIndex ?? i - 1) !== (sl.sourceIndex ?? i);
            return (
              <figure key={i} className="flex min-w-0 flex-col gap-1.5">
                <div className="overflow-hidden rounded-lg ring-1 ring-border">
                  <SlideView slide={sl} index={i} total={deck.slides.length} look={look} />
                </div>
                <figcaption className="flex min-w-0 items-start gap-1 text-xs text-muted-foreground">
                  <span className="shrink-0">{first ? at?.number : `${at?.number}, continued`}</span>
                  {first && !!at?.notes.length && <span className="min-w-0 text-amber-600 dark:text-amber-400">· Not taken over: {at.notes.join(", ")}</span>}
                </figcaption>
              </figure>
            );
          })}
        </div>
        {shown.length < deck.slides.length && (
          <Button variant="outline" className="mt-3 h-8 w-full text-xs" onClick={() => setAll(true)}>
            Show all {deck.slides.length} slides
          </Button>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <ToggleRow label="Keep the presentation's colours" sub={kit?.auto ? "Off: the brand kit of this repository" : "Its accent colour and backgrounds"} checked={colors} onChange={setOwn} />
        {hiddenSlides > 0 && <ToggleRow label={`Include ${hiddenSlides} hidden ${hiddenSlides === 1 ? "slide" : "slides"}`} sub="Hidden in PowerPoint; shown here like any other" checked={hidden} onChange={setHidden} />}
      </div>
      {failed && <p role="alert" className="text-[13px] text-red-400">{failed}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs text-muted-foreground">
          {written.slides.length} {written.slides.length === 1 ? "slide" : "slides"}
          {noted > 0 && ` · ${noted} with something not taken over`}
          {written.empty.length > 0 && ` · left out, nothing to import: ${written.empty.join(", ")}`}
        </span>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => useImport.getState().choose(null)} disabled={busy}>Other file</Button>
          <Button onClick={() => void run()} disabled={busy || !repo}>
            {busy ? "Importing…" : "Create deck"}
          </Button>
        </div>
      </div>
    </>
  );
}
