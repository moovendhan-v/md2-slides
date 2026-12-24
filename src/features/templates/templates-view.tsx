"use client";

import { useMemo, useRef, useState } from "react";
import type { TemplateRecord, TemplateSource } from "@/engine/types";
import { Seg } from "@/components/common/controls";
import { Pager } from "@/components/common/pager";
import { Icon } from "@/components/common/icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useTemplateCategories, useTemplatesQuery } from "@/hooks/use-queries";
import { useFileActions } from "@/hooks/use-file-actions";
import { useUi } from "@/stores/ui";
import { CONTRIBUTORS, type Contributor } from "@/data";
import { TemplateCard } from "./template-card";
import { TemplatePreviewDialog } from "./template-preview-dialog";
import { ContributorCard } from "@/features/community/contributor-card";
import { ContributorProfileDialog } from "@/features/community/contributor-profile-dialog";
import { BRAND } from "@/lib/brand";

const PER = 9;

type TabSource = "builtin" | "single" | "community" | "contributors";

export function TemplatesView() {
  const [source, setSource] = useState<TabSource>("builtin");
  const [category, setCategory] = useState("All");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const [preview, setPreview] = useState<TemplateRecord | null>(null);
  const [contributorProfile, setContributorProfile] = useState<Contributor | null>(null);
  const [contributorGithub, setContributorGithub] = useState<string | null>(null);

  const setView = useUi((s) => s.setView);
  const { createFromTemplate } = useFileActions();

  const querySource = (source === "contributors" ? "community" : source) as Exclude<TemplateSource, "all">;
  const { data, isFetching } = useTemplatesQuery({ source: querySource, category, q, page, per: PER });
  const cats = ["All", ...(useTemplateCategories(querySource).data ?? [])];

  const scroller = useRef<HTMLDivElement>(null);
  const goTo = (n: number) => {
    setPage(n);
    scroller.current?.scrollTo({ top: 0 });
  };

  const reset = (fn: () => void) => {
    fn();
    setPage(0);
  };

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
    <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto">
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

        <div className="flex flex-wrap items-center gap-3">
          <Seg
            value={source}
            onChange={(v) =>
              reset(() => {
                setSource(v);
                setCategory("All");
              })
            }
            options={[
              { id: "builtin", label: "Decks" },
              { id: "single", label: "Single slides" },
              { id: "community", label: "Community" },
              { id: "contributors", label: "Contributors" },
            ]}
          />
          {source !== "contributors" &&
            (cats.length <= 11 ? (
              <Seg pill value={category} onChange={(v) => reset(() => setCategory(v))} options={cats.map((id) => ({ id, label: id }))} />
            ) : (
              // Too many for buttons.
              <div className="relative">
                <select
                  aria-label="Category"
                  value={category}
                  onChange={(e) => reset(() => setCategory(e.target.value))}
                  className="h-9 appearance-none rounded-md border border-zinc-800 bg-transparent pr-8 pl-3 text-[13px] outline-none focus-visible:border-ring [&>option]:bg-popover"
                >
                  {cats.map((c) => (
                    <option key={c} value={c}>
                      {c === "All" ? "All categories" : c}
                    </option>
                  ))}
                </select>
                <Icon name="caret-down" className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-zinc-500" />
              </div>
            ))}
          <div className="relative ml-auto w-full sm:w-60">
            <Icon name="magnifying-glass" className="absolute top-1/2 left-3 -translate-y-1/2 text-zinc-500" />
            <Input
              value={q}
              onChange={(e) => reset(() => setQ(e.target.value))}
              placeholder={source === "contributors" ? "Search contributors…" : "Search templates…"}
              className="h-9 border-zinc-800 pl-9 text-[13px]"
            />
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
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3" style={{ opacity: isFetching ? 0.7 : 1 }}>
            {data?.items.map((t) => (
              <TemplateCard
                key={t.id}
                template={t}
                onOpen={() => setPreview(t)}
                onAuthorClick={(github) => github && setContributorGithub(github)}
              />
            ))}
          </div>
        )}

        {source !== "contributors" && data && (data.total ? <Pager page={data.page} per={PER} total={data.total} noun="templates" onPage={goTo} /> : <p className="py-12 text-center text-sm text-zinc-500">No templates match</p>)}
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
