"use client";

import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/common/icon";
import { loadLogos, logoUrl, useLogos } from "@/components/slide/arch-logos";
import { tileIcon, type TileIcon } from "@/domain/arch/icon";
import { loadIconCatalog } from "@/domain/icons/catalog";
import { searchIcons, type IconInfo } from "@/domain/icons/search";
import { COMMON, PARTS, TOOLS } from "@/domain/suggest/tools";
import { cn } from "@/lib/utils";

/** Something to put on a tile: a brand, an everyday part of a system, or any icon. */
export interface Part {
  name: string;
  /** What goes in brackets. */
  icon: string;
  picture: TileIcon;
}

const partOf = (name: string): Part => {
  const picture = tileIcon({ name });
  return { name, picture, icon: "logo" in picture ? picture.logo : `ph-${picture.icon}` };
};
const BRANDS = TOOLS.map(partOf);
const COMMON_BRANDS = BRANDS.filter((p) => COMMON.has(p.name));
const EVERYDAY = PARTS.map(partOf);
const words = (icon: string) => icon.charAt(0).toUpperCase() + icon.slice(1).replace(/-/g, " ");
const flat = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** The ones to have at hand while drawing. */
export const HANDY: Part[] = ["Users", "Next.js", "API", "PostgreSQL", "Redis", "Kafka", "Queue", "Worker", "AWS Lambda", "S3", "Docker", "OpenAI"].map(partOf);

export function PartIcon({ picture, size }: { picture: TileIcon; size: number }) {
  const logos = useLogos();
  if ("icon" in picture) return <Icon name={picture.icon} style={{ fontSize: size, lineHeight: 1, color: "#27272a" }} />;
  const l = logos[picture.logo];
  // Data URL, so there is nothing for next/image to optimise.
  // eslint-disable-next-line @next/next/no-img-element
  return l ? <img src={logoUrl(l)} alt="" draggable={false} style={{ width: size, height: size, objectFit: "contain" }} /> : <span style={{ width: size, height: size }} />;
}

/** Every logo and icon, found by name. Enter takes the first. */
export function PartGrid({ value, onPick, label, once }: { value?: string; /** Every picture only once: the name doesn't matter. */ once?: boolean; onPick: (p: Part) => void; label: string }) {
  const [q, setQ] = useState("");
  const [icons, setIcons] = useState<IconInfo[]>([]);
  useEffect(() => {
    void loadLogos();
    void loadIconCatalog().then(setIcons);
  }, []);
  const sections = useMemo((): [string, Part[]][] => {
    const f = flat(q);
    if (!f) return [["Logos", COMMON_BRANDS], ["Parts", EVERYDAY], ["More logos", BRANDS.filter((p) => !COMMON.has(p.name))]];
    const at = (p: Part) => (flat(p.name).startsWith(f) ? 0 : flat(p.name).includes(f) || p.icon.includes(f) ? 1 : 2);
    const hits = (list: Part[]) => list.filter((p) => at(p) < 2).sort((a, b) => at(a) - at(b));
    const found = searchIcons(icons, q).slice(0, 48).map((i): Part => ({ name: words(i.name), icon: `ph-${i.name}`, picture: { icon: i.name } }));
    return [["Logos", hits(BRANDS)], ["Icons", found]];
  }, [q, icons]);
  const seen = new Set<string>();
  const filled = sections.map(([title, list]): [string, Part[]] => [title, once ? list.filter((p) => !seen.has(p.icon) && seen.add(p.icon)) : list]).filter(([, list]) => list.length);

  return (
    <div className="flex min-h-0 flex-col gap-2">
      <label className="flex h-9 shrink-0 items-center gap-2 rounded-md border border-border bg-background px-2.5 focus-within:border-ring">
        <Icon name="magnifying-glass" className="text-muted-foreground" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && filled[0] && onPick(filled[0][1][0])}
          placeholder="Search logos and icons"
          aria-label="Search logos and icons"
          className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-muted-foreground/70"
        />
      </label>
      <div className="max-h-56 min-h-0 overflow-y-auto overscroll-contain pr-1">
        {filled.map(([title, list]) => (
          <section key={title} aria-label={title}>
            <h3 className="py-1 text-[11px] font-medium text-muted-foreground">{title}</h3>
            <div className="grid grid-cols-7 gap-1.5 pb-1.5">
              {list.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  title={p.name}
                  aria-label={`${label} ${p.name}`}
                  aria-pressed={value != null && value === p.icon}
                  onClick={() => onPick(p)}
                  className={cn("grid aspect-square place-items-center rounded-lg bg-white transition-transform outline-none hover:scale-110 focus-visible:ring-2 focus-visible:ring-blue-500 motion-reduce:transition-none", value === p.icon && "ring-2 ring-blue-500")}
                >
                  <PartIcon picture={p.picture} size={22} />
                </button>
              ))}
            </div>
          </section>
        ))}
        {!filled.length && <p className="py-6 text-center text-xs text-muted-foreground">Nothing matches “{q}”</p>}
      </div>
    </div>
  );
}
