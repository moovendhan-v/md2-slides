"use client";

import { createColumnHelper, createSortedRowModel, rowSortingFeature, tableFeatures, useTable } from "@tanstack/react-table";
import { useMemo, useState } from "react";
import { deckOptions, lookFromMeta, thumbLook, type Look } from "@/domain/deck/look";
import { paginate } from "@/domain/deck/paginate";
import type { Slide } from "@/engine/types";
import { useEngine } from "@/engine/provider";
import { Icon } from "@/components/common/icon";
import { Seg } from "@/components/common/controls";
import { SlideView } from "@/components/slide/slide-view";
import { DeckFileProvider } from "@/components/slide/use-asset";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useDeck } from "@/app-shell/deck-context";
import { EmptyState } from "@/components/common/empty-state";
import { useFileActions } from "@/hooks/use-file-actions";
import { useRepoTree } from "@/hooks/use-queries";
import { useSelectedRepos } from "@/hooks/use-selected-repos";
import { timeAgo } from "@/lib/time";
import { useDeckPreviews } from "./use-deck-previews";
import { cn } from "@/lib/utils";
import { pref, useSession } from "@/stores/session";
import { useUi } from "@/stores/ui";
import { fileKey, useWorkspace } from "@/stores/workspace";

type Status = "Synced" | "Modified" | "New";

interface DeckRow {
  key: string;
  dir: string;
  name: string;
  title: string;
  slides: number;
  status: Status;
  /** First slide and its look, once the file has loaded. */
  cover: { slide: Slide; look: Look } | null;
}

const STATUS_COLOR: Record<Status, string> = { Synced: "text-muted-foreground", New: "text-green-400", Modified: "text-amber-400" };
const features = tableFeatures({ rowSortingFeature, sortedRowModel: createSortedRowModel() });
const col = createColumnHelper<typeof features, DeckRow>();
const columns = col.columns([
  col.accessor("name", {
    header: "File",
    cell: (c) => (
      <span className="flex items-center gap-2">
        <Icon name="file-md" className="text-blue-400" />
        <span className="text-zinc-500">{c.row.original.dir}</span>
        <span className="font-medium text-zinc-50">{c.getValue()}</span>
      </span>
    ),
  }),
  col.accessor("title", { header: "First slide", cell: (c) => <span className="text-zinc-300">{c.getValue()}</span> }),
  col.accessor("slides", { header: "Slides", cell: (c) => <span className="text-zinc-300">{c.getValue()}</span> }),
  col.accessor("status", { header: "Status", cell: (c) => <span className={cn("text-xs", STATUS_COLOR[c.getValue()])}>{c.getValue()}</span> }),
]);

/** A deck as its first slide, so it is recognised at a glance. */
function DeckCard({ row, onOpen }: { row: DeckRow; onOpen: () => void }) {
  return (
    // Not a <button>: slides can contain buttons of their own.
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onOpen())}
      title={`Open ${row.dir}${row.name}`}
      className="flex cursor-pointer flex-col overflow-hidden rounded-xl border border-border bg-card text-left transition-colors hover:border-blue-500"
    >
      <div className="grid aspect-video w-full place-items-center overflow-hidden border-b border-border bg-muted">
        {row.cover ? (
          <div className="pointer-events-none w-full" inert>
            <DeckFileProvider value={row.key}>
              <SlideView slide={row.cover.slide} index={0} total={1} look={row.cover.look} />
            </DeckFileProvider>
          </div>
        ) : (
          <Icon name="presentation" className="text-3xl text-muted-foreground" />
        )}
      </div>
      <div className="flex w-full flex-col gap-1 px-4 py-3">
        <span className="flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-sm font-medium">{row.cover ? row.title : row.name}</span>
          {row.status !== "Synced" && <span className={cn("shrink-0 text-xs font-medium", STATUS_COLOR[row.status])}>{row.status}</span>}
        </span>
        <span className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="min-w-0 flex-1 truncate">{row.dir}{row.name}</span>
          {row.cover && <span className="shrink-0">{row.slides} {row.slides === 1 ? "slide" : "slides"}</span>}
        </span>
      </div>
    </div>
  );
}

export function RepoView() {
  const engine = useEngine();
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
  const repo = repos.find((r) => r.id === repoView) ?? repos[0];
  const tree = useRepoTree(repo);
  const all = useMemo(() => (repo ? paths[repo.id] ?? [] : []), [paths, repo]);
  useDeckPreviews(repo, all);

  const rows = useMemo<DeckRow[]>(
    () =>
      !repo ? [] : all
        .filter((p) => p.endsWith(".md"))
        .map((p) => {
          const key = fileKey(repo.id, p);
          const loaded = files[key] != null;
          const deck = engine.parse(files[key] ?? "");
          const first = loaded ? deck.slides[0] : undefined;
          return {
            key,
            dir: p.includes("/") ? p.slice(0, p.lastIndexOf("/") + 1) : "",
            name: p.split("/").pop() ?? p,
            title: loaded ? deck.meta.title || deck.slides[0]?.title || "Untitled" : "…",
            // As the editor counts them: a long slide continues over several.
            slides: loaded ? paginate(deck, deckOptions(deck.meta)).slides.length : 0,
            status: orig[key] == null ? "New" : files[key] !== orig[key] ? "Modified" : "Synced",
            cover: first ? { slide: first, look: thumbLook(lookFromMeta(deck.meta)) } : null,
          };
        }),
    [all, repo, files, orig, engine],
  );
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return needle ? rows.filter((r) => `${r.dir}${r.name} ${r.title}`.toLowerCase().includes(needle)) : rows;
  }, [rows, q]);
  const table = useTable({ features, columns, data: shown });
  const hidden = all.length - rows.length;

  if (!repo)
    return (
      <EmptyState icon="github-logo" title={hasChosen ? "Repository not available" : "Choose your repositories"} body="Pick the repositories that hold your decks. Only those are shown, and their files load when you open them.">
        <Button onClick={() => useUi.getState().openModal("repos")}>
          Choose repositories
        </Button>
      </EmptyState>
    );

  return (
    <div className="min-h-0 flex-1 overflow-auto">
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
            {shown.map((r) => (
              <DeckCard key={r.key} row={r} onOpen={() => void openFile(r.key)} />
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
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {table.getRowModel().rows.map((row) => (
                <TableRow key={row.id} className="h-11 cursor-pointer border-zinc-800 hover:bg-zinc-900/60" onClick={() => void openFile(row.original.key)}>
                  {row.getAllCells().map((c) => (
                    <TableCell key={c.id} className="text-[13px]">
                      <table.FlexRender cell={c} />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        )}
        {tree.isError && <p className="text-xs text-red-400">Could not load files: {tree.error.message}</p>}
        {!tree.isPending && !rows.length && !tree.isError && (
          <EmptyState icon="file-md" title="No Markdown decks in this repo" body="Create one with “New deck” or start from a template — nothing reaches GitHub until you commit." />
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
