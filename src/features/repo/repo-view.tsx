"use client";

import { createColumnHelper, createSortedRowModel, rowSortingFeature, tableFeatures, useTable } from "@tanstack/react-table";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { deckOptions, lookFromMeta, thumbLook, type Look } from "@/domain/deck/look";
import { paginate } from "@/domain/deck/paginate";
import type { Slide } from "@/engine/types";
import { useEngine } from "@/engine/provider";
import { Icon } from "@/components/common/icon";
import { Seg } from "@/components/common/controls";
import { Pager } from "@/components/common/pager";
import { SlideView } from "@/components/slide/slide-view";
import { DeckFileProvider } from "@/components/slide/use-asset";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useDeck } from "@/app-shell/deck-context";
import { EmptyState } from "@/components/common/empty-state";
import { useFileActions } from "@/hooks/use-file-actions";
import { useRepoTree } from "@/hooks/use-queries";
import { useScrollPages } from "@/hooks/use-scroll-pages";
import { useSelectedRepos } from "@/hooks/use-selected-repos";
import { timeAgo } from "@/lib/time";
import { isPresentation, startImport } from "@/stores/import";
import { useDeckPreviews } from "./use-deck-previews";
import { cn } from "@/lib/utils";
import { pref, useSession } from "@/stores/session";
import { useUi } from "@/stores/ui";
import { fileKey, splitKey, useWorkspace } from "@/stores/workspace";

/** Decks per page. Only the pages around the one in view are fetched and drawn, so a repo can hold any number. */
const PER = 12;

type Status = "Synced" | "Modified" | "New";

interface DeckRow {
  key: string;
  dir: string;
  name: string;
  status: Status;
}

/** What is only known once the file has loaded. */
interface DeckPreview {
  title: string;
  slides: number;
  /** First slide and its look. */
  cover: { slide: Slide; look: Look } | null;
}

const STATUS_COLOR: Record<Status, string> = { Synced: "text-muted-foreground", New: "text-green-400", Modified: "text-amber-400" };
const features = tableFeatures({ rowSortingFeature, sortedRowModel: createSortedRowModel() });
const col = createColumnHelper<typeof features, DeckRow>();
const columns = col.columns([
  col.accessor((r) => r.dir + r.name, {
    id: "name",
    header: "File",
    cell: (c) => (
      <span className="flex items-center gap-2">
        <Icon name="file-md" className="text-blue-400" />
        <span className="text-zinc-500">{c.row.original.dir}</span>
        <span className="font-medium text-zinc-50">{c.row.original.name}</span>
      </span>
    ),
  }),
  col.accessor("status", { header: "Status", cell: (c) => <span className={cn("text-xs", STATUS_COLOR[c.getValue()])}>{c.getValue()}</span> }),
]);

/** Title of a loaded deck, cheaply: enough to search by. */
const titleOf = (md?: string) => md?.match(/^(?:title:|#{1,2}\s)\s*(.+)$/m)?.[1] ?? "";

/** The deck's title, length and first slide, or null until its file has loaded. Reads its own file only. */
function useDeckPreview(key: string): DeckPreview | null {
  const engine = useEngine();
  const md = useWorkspace((s) => s.files[key]);
  return useMemo(() => {
    if (md == null) return null;
    const deck = engine.parse(md);
    const first = deck.slides[0];
    return {
      title: deck.meta.title || first?.title || "Untitled",
      // As the editor counts them: a long slide continues over several.
      slides: paginate(deck, deckOptions(deck.meta)).slides.length,
      cover: first ? { slide: first, look: thumbLook(lookFromMeta(deck.meta)) } : null,
    };
  }, [md, engine]);
}

function PreviewCells({ fileKey: key, failed }: { fileKey: string; failed: boolean }) {
  const preview = useDeckPreview(key);
  const empty = failed ? "–" : "…";
  return (
    <>
      <TableCell className="text-[13px] text-zinc-300">{preview?.title ?? empty}</TableCell>
      <TableCell className="text-[13px] text-zinc-300">{preview?.slides ?? empty}</TableCell>
    </>
  );
}

/** A deck as its first slide, so it is recognised at a glance. The slide is drawn only when `near` the view. */
function DeckCard({ row, near, pageStart, failed, onOpen }: { row: DeckRow; near: boolean; pageStart?: number; failed: boolean; onOpen: () => void }) {
  const preview = useDeckPreview(row.key);
  const cover = near ? preview?.cover : null;
  return (
    // Not a <button>: slides can contain buttons of their own.
    <div
      role="button"
      tabIndex={0}
      data-page-start={pageStart}
      onClick={onOpen}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onOpen())}
      title={`Open ${row.dir}${row.name}`}
      className="flex cursor-pointer flex-col overflow-hidden rounded-xl border border-border bg-card text-left transition-colors hover:border-blue-500"
    >
      <div className="grid aspect-video w-full place-items-center overflow-hidden border-b border-border bg-muted">
        {cover ? (
          <div className="pointer-events-none w-full" inert>
            <DeckFileProvider value={row.key}>
              <SlideView slide={cover.slide} index={0} total={1} look={cover.look} />
            </DeckFileProvider>
          </div>
        ) : (near && preview) || failed ? (
          <span className="flex flex-col items-center gap-2 text-xs text-muted-foreground">
            <Icon name={failed ? "warning-circle" : "presentation"} className="text-3xl" />
            {failed ? "Preview could not be loaded" : "Empty deck"}
          </span>
        ) : (
          <div className="size-full animate-pulse bg-gradient-to-br from-muted to-accent" aria-label="Loading preview" />
        )}
      </div>
      <div className="flex w-full flex-col gap-1 px-4 py-3">
        <span className="flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-sm font-medium">{preview?.title ?? row.name}</span>
          {row.status !== "Synced" && <span className={cn("shrink-0 text-xs font-medium", STATUS_COLOR[row.status])}>{row.status}</span>}
        </span>
        <span className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="min-w-0 flex-1 truncate">{row.dir}{row.name}</span>
          {preview && <span className="shrink-0">{preview.slides} {preview.slides === 1 ? "slide" : "slides"}</span>}
        </span>
      </div>
    </div>
  );
}

export function RepoView() {
  const { repo: activeRepo } = useDeck();
  const repoView = useUi((s) => s.repoView) ?? activeRepo;
  const setView = useUi((s) => s.setView);
  const { repos, hasChosen } = useSelectedRepos();
  const paths = useWorkspace((s) => s.paths);
  const files = useWorkspace((s) => s.files);
  const orig = useWorkspace((s) => s.orig);
  const { openFile, newDeck } = useFileActions();
  const asList = useSession((s) => pref(s.prefs, "deckList", false));
  const togglePref = useSession((s) => s.togglePref);
  const [q, setQ] = useState("");
  const [dropping, setDropping] = useState(false);
  const repo = repos.find((r) => r.id === repoView) ?? repos[0];
  const tree = useRepoTree(repo);
  const all = useMemo(() => (repo ? paths[repo.id] ?? [] : []), [paths, repo]);

  const rows = useMemo<DeckRow[]>(
    () =>
      !repo ? [] : all
        .filter((p) => p.endsWith(".md"))
        .map((p) => {
          const key = fileKey(repo.id, p);
          return {
            key,
            dir: p.includes("/") ? p.slice(0, p.lastIndexOf("/") + 1) : "",
            name: p.split("/").pop() ?? p,
            // Not loaded yet means nobody edited it.
            status: files[key] == null ? "Synced" : orig[key] == null ? "New" : files[key] !== orig[key] ? "Modified" : "Synced",
          };
        }),
    [all, repo, files, orig],
  );
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return needle ? rows.filter((r) => `${r.dir}${r.name} ${titleOf(files[r.key])}`.toLowerCase().includes(needle)) : rows;
  }, [rows, q, files]);
  const table = useTable({ features, columns, data: shown });
  const hidden = all.length - rows.length;

  // One long list: decks load as they are scrolled to, and the pager jumps along it.
  const scroller = useRef<HTMLDivElement>(null);
  const { page, goTo, near } = useScrollPages(scroller, { list: `${repo?.id}@${repo?.branch} ${asList} ${q}`, total: shown.length, per: PER });
  const tableRows = table.getRowModel().rows;
  const listed = asList ? tableRows.map((r) => r.original) : shown;
  const failed = useDeckPreviews(repo, listed.filter((_, i) => near(i)).map((r) => splitKey(r.key).path));
  const pageStart = (i: number) => (i % PER ? undefined : i / PER);

  if (!repo)
    return (
      <EmptyState icon="github-logo" title={hasChosen ? "Repository not available" : "Choose your repositories"} body="Pick the repositories that hold your decks. Only those are shown, and their files load when you open them.">
        <Button onClick={() => useUi.getState().openModal("repos")}>
          Choose repositories
        </Button>
      </EmptyState>
    );

  return (
    <div
      ref={scroller}
      className={cn("min-h-0 flex-1 overflow-auto", dropping && "ring-2 ring-blue-500 ring-inset")}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setDropping(true);
      }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setDropping(false)}
      onDrop={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        // Also for other files: the browser would leave the page to open them.
        e.preventDefault();
        setDropping(false);
        const file = [...e.dataTransfer.files].find(isPresentation);
        if (file) startImport(file);
        else toast.error("Drop a PowerPoint file (.pptx) here to import it");
      }}
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-8 md:px-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-1.5">
            <h1 className="flex items-center gap-2.5 text-2xl font-semibold tracking-tight">
              <span className="truncate">{repo.id.split("/")[1]}</span>
              {repo.private && <Icon name="lock-simple" className="text-base text-muted-foreground" title="Private repository" />}
            </h1>
            <p className="text-[13px] text-muted-foreground">
              {tree.isPending ? "Loading decks…" : `${rows.length} ${rows.length === 1 ? "deck" : "decks"}`} · pushed {timeAgo(repo.pushedAt)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="h-9 gap-1.5 border-input bg-transparent" onClick={() => useUi.getState().openModal("brand")}>
              <Icon name="seal-check" /> Brand kit
            </Button>
            <Button variant="outline" className="h-9 gap-1.5 border-input bg-transparent" onClick={() => startImport()}>
              <Icon name="microsoft-powerpoint-logo" /> Import PowerPoint
            </Button>
            <Button variant="outline" className="h-9 gap-1.5 border-input bg-transparent" onClick={() => setView("templates")}>
              <Icon name="squares-four" /> Use a template
            </Button>
            <Button className="h-9 gap-1.5 font-semibold" onClick={newDeck}>
              <Icon name="plus" /> New deck
            </Button>
          </div>
        </div>
        {rows.length > 0 && (
          <div className="flex items-center gap-3">
            <div className="relative min-w-0 flex-1 sm:max-w-xs">
              <Icon name="magnifying-glass" className="absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a deck…" aria-label="Find a deck" className="h-9 pl-9 text-[13px]" />
            </div>
            <Seg
              size="sm"
              className="ml-auto shrink-0"
              value={asList ? "list" : "grid"}
              onChange={(v) => (v === "list") !== asList && togglePref("deckList", false)}
              options={[
                { id: "grid", label: "Grid", icon: "squares-four" },
                { id: "list", label: "List", icon: "list" },
              ]}
            />
          </div>
        )}
        {rows.length > 0 && !shown.length && <p className="py-12 text-center text-sm text-muted-foreground">No decks match “{q}”</p>}
        {!asList && (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {shown.map((r, i) => (
              <DeckCard key={r.key} row={r} near={near(i)} pageStart={pageStart(i)} failed={failed.has(splitKey(r.key).path)} onOpen={() => void openFile(r.key)} />
            ))}
          </div>
        )}
        {asList && shown.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-zinc-800">
          <Table>
            <TableHeader>
              {table.getHeaderGroups().map((hg) => (
                <TableRow key={hg.id} className="border-zinc-800 hover:bg-transparent">
                  {hg.headers.map((h) => (
                    <TableHead key={h.id} className="h-9 cursor-pointer text-xs font-normal text-zinc-500 select-none" onClick={h.column.getToggleSortingHandler()}>
                      <table.FlexRender header={h} />
                      {{ asc: " ↑", desc: " ↓" }[h.column.getIsSorted() as string] ?? ""}
                    </TableHead>
                  ))}
                  <TableHead className="h-9 text-xs font-normal text-zinc-500">First slide</TableHead>
                  <TableHead className="h-9 text-xs font-normal text-zinc-500">Slides</TableHead>
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {tableRows.map((row, i) => (
                <TableRow key={row.id} data-page-start={pageStart(i)} className="h-11 cursor-pointer border-zinc-800 hover:bg-zinc-900/60" onClick={() => void openFile(row.original.key)}>
                  {row.getAllCells().map((c) => (
                    <TableCell key={c.id} className="text-[13px]">
                      <table.FlexRender cell={c} />
                    </TableCell>
                  ))}
                  <PreviewCells fileKey={row.original.key} failed={failed.has(splitKey(row.original.key).path)} />
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        )}
        {shown.length > PER && (
          // Always in reach, however long the list is.
          <div className="sticky bottom-3 z-10 rounded-xl border border-border bg-background/95 px-3 py-2 shadow-lg backdrop-blur">
            <Pager page={page} per={PER} total={shown.length} noun="decks" onPage={goTo} />
          </div>
        )}
        {tree.isError && <p className="text-xs text-red-400">Could not load files: {tree.error.message}</p>}
        {!tree.isPending && !rows.length && !tree.isError && (
          <EmptyState icon="file-md" title="No Markdown decks in this repo" body="Create one with “New deck” import a PowerPoint, or start from a template — nothing reaches GitHub until you commit." />
        )}
        {hidden > 0 && (
          <p className="flex items-center gap-2 text-xs text-zinc-500">
            <Icon name="info" /> {hidden} non-Markdown file{hidden > 1 ? "s" : ""} hidden (assets, config)
          </p>
        )}
      </div>
    </div>
  );
}
