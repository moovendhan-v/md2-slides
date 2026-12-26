"use client";

import { useMemo, useRef, useState } from "react";
import type { TemplateRecord, TemplateSource } from "@/engine/types";
import { Seg } from "@/components/common/controls";
import { Icon } from "@/components/common/icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useTemplateCategories, useTemplatePages } from "@/hooks/use-queries";
import { useScrollPages } from "@/hooks/use-scroll-pages";
import { useFileActions } from "@/hooks/use-file-actions";
import { useUi } from "@/stores/ui";
import { CONTRIBUTORS, type Contributor } from "@/data";
import { CategoryPicker } from "./category-picker";
import { ListPlace } from "./list-place";
import { TemplateSlot } from "./template-card";
import { TemplatePreviewDialog } from "./template-preview-dialog";
import { ContributorCard } from "@/features/community/contributor-card";
import { ContributorProfileDialog } from "@/features/community/contributor-profile-dialog";
import { BRAND } from "@/lib/brand";

/** Templates per page. Only the pages around the one in view are loaded and drawn. */
const PER = 12;

type TabSource = "builtin" | "single" | "community" | "contributors";

export function TemplatesView() {
  const [source, setSource] = useState<TabSource>("single");
  const [category, setCategory] = useState("All");
  const [q, setQ] = useState("");
  const [preview, setPreview] = useState<TemplateRecord | null>(null);
  const [contributorProfile, setContributorProfile] = useState<Contributor | null>(null);
  const [contributorGithub, setContributorGithub] = useState<string | null>(null);

  const setView = useUi((s) => s.setView);
  const { createFromTemplate } = useFileActions();

  const querySource = (source === "contributors" ? "community" : source) as Exclude<TemplateSource, "all">;
  const scroller = useRef<HTMLDivElement>(null);
  const [total, setTotal] = useState(0);
  const { page, goTo } = useScrollPages(scroller, { list: `${source} ${category} ${q}`, total, per: PER });
  const found = useTemplatePages({ source: querySource, category, q }, PER, [page - 1, page, page + 1, page + 2, page + 3].filter((p) => p >= 0 && p * PER < total));
  if (found.total != null && found.total !== total) setTotal(found.total);
  const cats = useTemplateCategories(querySource).data ?? [];

  const filteredContributors = useMemo(() => {
    if (source !== "contributors") return [];
    return CONTRIBUTORS.filter((c) => {
      if (!q) return true;
      const query = q.toLowerCase();
      return (
        c.github.toLowerCase().includes(query) ||
        (c.name && c.name.toLowerCase().includes(query)) ||
        (c.role && c.role.toLowerCase().includes(query)) ||
        (c.bio && c.bio.toLowerCase().includes(query)) ||
        (c.categories && c.categories.some((cat) => cat.toLowerCase().includes(query)))
      );
    });
  }, [source, q]);

  return (
    <div ref={scroller} data-scroller="" className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-8 md:px-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <h1 className="text-2xl font-semibold tracking-tight">
              {source === "contributors" ? "Community Contributors" : "Templates"}
            </h1>
            <p className="text-[13px] text-zinc-500">
              {source === "contributors"
                ? "Developers and designers who craft community slide templates for md2slides."
                : "Start a deck from a layout. Each one is plain Markdown plus theme settings in its front-matter."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {source === "community" && (
              <Button variant="outline" className="gap-1.5 border-zinc-800" onClick={() => setView("studio")}>
                <Icon name="code-block" /> Build a layout in the studio
              </Button>
            )}
            {source === "contributors" && (
              <Button variant="outline" className="gap-1.5 border-zinc-800" asChild>
                <a href={`${BRAND.repo}/blob/main/CONTRIBUTING.md`} target="_blank" rel="noopener noreferrer">
                  <Icon name="git-pull-request" /> Contribute a template
                </a>
              </Button>
            )}
          </div>
        </div>

        <div data-list-top="" className="-mb-6 h-0" />
        {/* Stays in reach, however far the list is scrolled. */}
        <div data-list-bar="" className="sticky top-0 z-20 -mx-6 flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border/70 bg-background/95 px-6 py-3 backdrop-blur-md md:-mx-10 md:px-10">
          <Seg
            className="max-w-full flex-nowrap overflow-x-auto [scrollbar-width:none]"
            value={source}
            onChange={(v) => {
              setSource(v);
              setCategory("All");
            }}
            options={[
              { id: "single", label: "Single slides" },
              { id: "builtin", label: "Decks" },
              { id: "community", label: "Community" },
              { id: "contributors", label: "Contributors" },
            ]}
          />
          {source !== "contributors" && <CategoryPicker categories={cats} value={category} onChange={setCategory} />}
          <div className="relative ml-auto min-w-0 flex-1 sm:w-60 sm:flex-none">
            <Icon name="magnifying-glass" className="absolute top-1/2 left-3 -translate-y-1/2 text-zinc-500" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={source === "contributors" ? "Search contributors…" : "Search templates…"}
              className="h-9 border-zinc-800 pr-9 pl-9 text-[13px]"
            />
            {q && (
              <button type="button" aria-label="Clear the search" onClick={() => setQ("")} className="absolute top-1/2 right-1 grid size-7 -translate-y-1/2 place-items-center rounded text-zinc-500 hover:text-foreground">
                <Icon name="x" />
              </button>
            )}
          </div>
        </div>

        {source === "contributors" ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {filteredContributors.map((c) => (
              <ContributorCard key={c.github} contributor={c} onOpenProfile={(c) => setContributorProfile(c)} />
            ))}
            {filteredContributors.length === 0 && (
              <div className="col-span-full py-16 text-center text-sm text-zinc-500">
                No contributors match “{q}”
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: total }, (_, i) => (
              <TemplateSlot key={i} template={found.items.get(i)} pageStart={i % PER ? undefined : i / PER} onOpen={setPreview} onAuthorClick={(github) => github && setContributorGithub(github)} />
            ))}
          </div>
        )}

        {source !== "contributors" && total > PER && (
          <ListPlace page={page} per={PER} total={total} onPage={goTo} />
        )}
        {source !== "contributors" && found.total === 0 && <p className="py-12 text-center text-sm text-zinc-500">No templates match</p>}
      </div>

      <TemplatePreviewDialog template={preview} onClose={() => setPreview(null)} />

      <ContributorProfileDialog
        contributor={contributorProfile}
        github={contributorGithub}
        onClose={() => {
          setContributorProfile(null);
          setContributorGithub(null);
        }}
        onPreviewTemplate={(t) => {
          setPreview(t);
        }}
        onUseTemplate={(t) => {
          createFromTemplate(t);
          setContributorProfile(null);
          setContributorGithub(null);
        }}
      />
    </div>
  );
}
