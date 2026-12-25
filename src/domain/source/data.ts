import { csvLine } from "@/domain/deck/csv";

/** What a `:::csv` block reads from its file, changed in the Markdown. `null` takes a choice away. */
export interface DataPatch {
  /** Path as the deck refers to it. */
  file?: string;
  /** The first names the rows, the others are shown beside or as bars and lines. */
  columns?: string[] | null;
  first?: number | null;
  last?: number | null;
}

const arg = (head: string, key: string, value: string | null | undefined) => {
  if (value === undefined) return head;
  const there = new RegExp(`\\s+${key}=\\S*`);
  if (value === null) return head.replace(there, "");
  const text = ` ${key}=${value}`;
  return there.test(head) ? head.replace(there, () => text) : head + text;
};

export function setData(src: string, line: number, patch: DataPatch): string {
  const L = src.split("\n");
  if (!/^\s*:::csv\b/.test(L[line] ?? "")) return src;
  const text = (n: number | null | undefined) => (n === undefined ? undefined : n === null ? null : String(n));
  L[line] = arg(arg(arg(L[line].trimEnd(), "file", patch.file?.replaceAll(" ", "%20")), "first", text(patch.first)), "last", text(patch.last));
  if (patch.columns !== undefined) {
    let end = line + 1;
    while (end < L.length && !/^(:::|---)$/.test(L[end].trim())) end++;
    L.splice(line + 1, end - line - 1, ...(patch.columns?.length ? [csvLine(patch.columns)] : []));
  }
  return L.join("\n");
}

export const dataBlock = (file: string, style: string) => `:::csv style=${style} file=${file.replaceAll(" ", "%20")}\n:::`;
