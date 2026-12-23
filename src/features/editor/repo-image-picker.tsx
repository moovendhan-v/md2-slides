"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useDeck } from "@/app-shell/deck-context";
import { Icon } from "@/components/common/icon";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { isRepoImage, relativeRef } from "@/domain/deck/assets";
import { useWorkspace } from "@/stores/workspace";

const NONE: string[] = [];

/** Pick an image that is already in the repository. The deck refers to the file; nothing is copied into it. */
export function RepoImagePicker({ onSelect }: { onSelect: (ref: string) => void }) {
  const { repo, path: deck } = useDeck();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const paths = useWorkspace((s) => s.paths[repo]) ?? NONE;
  const images = useMemo(() => paths.filter(isRepoImage), [paths]);
  const q = search.trim().toLowerCase();
  const shown = q ? images.filter((p) => p.toLowerCase().includes(q)) : images;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className="flex h-8 items-center gap-1.5 rounded-md border border-border px-2.5 text-xs whitespace-nowrap hover:bg-accent" title="Choose an image from this repository">
          <Icon name="folder-simple" className="text-blue-400" /> From repo
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-2">
        {images.length > 5 && (
          <input
            type="text"
            placeholder="Search images…"
            aria-label="Search images"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="mb-2 h-8 w-full rounded-md border border-border bg-card px-2.5 text-xs outline-none focus:border-ring"
          />
        )}
        <div className="flex max-h-64 flex-col overflow-y-auto">
          {shown.length === 0 && <p className="py-6 text-center text-xs text-muted-foreground">{images.length ? "No image matches." : "No images in this repository yet. Paste or drop one onto a slide."}</p>}
          {shown.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => {
                onSelect(relativeRef(deck, p));
                toast.success(`Using ${p}`);
                setOpen(false);
              }}
              className="flex items-center gap-2.5 rounded-md p-2 text-left text-xs hover:bg-accent"
            >
              <Icon name="image" className="text-base text-muted-foreground" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{p.split("/").pop()}</span>
                <span className="block truncate text-[11px] text-muted-foreground">{p}</span>
              </span>
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
