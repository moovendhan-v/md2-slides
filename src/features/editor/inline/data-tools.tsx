"use client";

import { useId, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import type { Block } from "@/engine/types";
import { useDeck } from "@/app-shell/deck-context";
import { Icon } from "@/components/common/icon";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { relativeRef } from "@/domain/deck/assets";
import { isDataFile } from "@/domain/deck/csv";
import { setData, type DataPatch } from "@/domain/source/data";
import { storeData } from "@/hooks/use-add-data";
import { useBlockActions } from "@/hooks/use-block-actions";
import { readDataFile } from "@/lib/data-file";
import { cn } from "@/lib/utils";
import { useRepoHost } from "@/stores/repo-host";
import { useWorkspace } from "@/stores/workspace";

const NONE: string[] = [];
const FIELD = "h-8 min-w-0 rounded-md border border-border bg-card px-2 text-xs outline-none focus:border-ring";
const ROWS: [string, string][] = [["", "All rows"], ["last-6", "Last 6"], ["last-12", "Last 12"], ["last-24", "Last 24"], ["first-5", "First 5"], ["first-10", "First 10"], ["first-20", "First 20"]];

/** Which file a chart or table is made from. */
function Files({ current, onPick }: { current: string; onPick: (ref: string) => void }) {
  const { repo, path: deck } = useDeck();
  const stores = useRepoHost((s) => !!s.host);
  const all = useWorkspace((s) => s.paths[repo]) ?? NONE;
  const files = useMemo(() => all.filter(isDataFile), [all]);
  const [search, setSearch] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const shown = files.filter((p) => p.toLowerCase().includes(search.trim().toLowerCase()));
  const upload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const stored = storeData(file.name, await readDataFile(file));
      if (stored) onPick(stored.ref);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  return (
    <div className="flex flex-col gap-2">
      {files.length > 6 && <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search files…" aria-label="Search files" className={FIELD} />}
      <div className="flex max-h-52 flex-col overflow-y-auto">
        {!shown.length && <p className="py-4 text-center text-xs text-muted-foreground">{files.length ? "No file matches." : "No .csv files here yet."}</p>}
        {shown.map((p) => {
          const ref = relativeRef(deck, p);
          return (
            <button key={p} type="button" onClick={() => onPick(ref)} className={cn("flex items-center gap-2.5 rounded-md p-2 text-left text-xs hover:bg-accent", ref === current && "bg-accent")}>
              <Icon name="file-csv" className="text-base text-muted-foreground" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{p.split("/").pop()}</span>
                <span className="block truncate text-[11px] text-muted-foreground">{p}</span>
              </span>
            </button>
          );
        })}
      </div>
      {stores && (
        <>
          <input ref={input} type="file" accept=".csv,.tsv" aria-label="Upload a CSV file" className="hidden" onChange={(e) => void upload(e.target.files?.[0])} />
          <button type="button" onClick={() => input.current?.click()} className="flex h-8 items-center justify-center gap-1.5 rounded-md border border-border text-xs hover:bg-accent">
            <Icon name="upload-simple" /> Upload a file
          </button>
        </>
      )}
    </div>
  );
}

/** For a chart or table made from a file: the file, its columns and rows. */
export function DataTools({ block, className }: { block: Block; className: string }) {
  const { change } = useBlockActions();
  const id = useId();
  const [choosing, setChoosing] = useState(false);
  const data = block.data!;
  // The slide is drawn a moment after the Markdown changes; choices show, and add up, right away.
  const [picked, setPicked] = useState<{ on: typeof data; columns: string[] } | null>(null);
  const set = (patch: DataPatch) => change((src) => setData(src, block.line, patch));
  const [label, ...series] = picked?.on === data ? picked.columns : data.columns;
  const choose = (columns: string[]) => {
    setPicked({ on: data, columns });
    set({ columns });
  };
  const args = block.args ?? {};
  const rows = args.first ? `first-${args.first}` : args.last ? `last-${args.last}` : "";
  const files = choosing || data.state !== "ready";
  const toggle = (name: string) => {
    const next = series.includes(name) ? series.filter((c) => c !== name) : data.head.filter((c) => series.includes(c) || c === name);
    if (next.length) choose([label, ...next.filter((c) => c !== label)]);
  };
  return (
    <Popover onOpenChange={() => setChoosing(false)}>
      <PopoverTrigger title="File, columns and rows" aria-label="Data" className={className}>
        <Icon name="file-csv" className="text-base" /> Data
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 gap-3 border-border bg-popover p-3" onOpenAutoFocus={(e) => e.preventDefault()}>
        <button type="button" onClick={() => setChoosing(!choosing)} aria-expanded={files} className="flex items-center gap-2 rounded-md border border-border px-2.5 py-2 text-left text-xs hover:bg-accent">
          <Icon name="file-csv" className="text-base text-muted-foreground" />
          <span className="min-w-0 flex-1 truncate font-medium" title={data.ref}>{data.ref.split("/").pop()}</span>
          <span className="text-muted-foreground">{data.state === "ready" ? `${data.total} rows` : data.state === "missing" ? "not found" : "loading"}</span>
          <Icon name="caret-down" className="text-[9px] text-muted-foreground" />
        </button>
        {files ? (
          <Files
            current={data.ref}
            onPick={(file) => {
              // Another file has other columns.
              set({ file, columns: null });
              setChoosing(false);
            }}
          />
        ) : (
          <>
            <label htmlFor={`${id}l`} className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
              {args.style === "table" || !args.style ? "First column" : "Labels"}
              <select id={`${id}l`} value={label} onChange={(e) => choose([e.target.value, ...series.filter((c) => c !== e.target.value)])} className={cn(FIELD, "w-40 text-foreground")}>
                {data.head.map((h, i) => <option key={i}>{h}</option>)}
              </select>
            </label>
            <fieldset className="flex flex-col gap-1">
              <legend className="mb-1 text-xs text-muted-foreground">Columns to show</legend>
              <div className="flex max-h-44 flex-col overflow-y-auto">
                {data.head.map((h, i) => h && h !== label && (
                  <label key={i} className="flex min-h-7 items-center gap-2 rounded-md px-1.5 text-xs hover:bg-accent">
                    <input type="checkbox" checked={series.includes(h)} onChange={() => toggle(h)} className="accent-blue-500" />
                    <span className="truncate">{h}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <label htmlFor={`${id}r`} className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
              Rows
              <select
                id={`${id}r`} value={rows}
                onChange={(e) => {
                  const [end, n] = e.target.value.split("-");
                  set({ first: end === "first" ? +n : null, last: end === "last" ? +n : null });
                }}
                className={cn(FIELD, "w-40 text-foreground")}
              >
                {!ROWS.some(([v]) => v === rows) && <option value={rows}>{rows.replace("-", " ")}</option>}
                {ROWS.map(([v, name]) => <option key={v} value={v}>{name}</option>)}
              </select>
            </label>
            {(block.rows?.length ?? 1) - 1 < data.chosen && <p className="text-xs text-muted-foreground">Shows {(block.rows?.length ?? 1) - 1} of {data.chosen} rows, as more would be hard to read.</p>}
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}
