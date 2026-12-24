"use client";

import type { ReactNode } from "react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Icon } from "./icon";

/** "100% ⌄": pick a size from a list. `names` gives a size a word instead of its number. */
export function SizeMenu({ label, value, sizes, names = {}, onChange, className, children }: { label: string; value: number; sizes: number[]; names?: Record<number, string>; onChange: (v: number) => void; className?: string; children?: ReactNode }) {
  const name = (v: number) => names[v] ?? `${v}%`;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label={`${label}: ${name(value)}`} title={label} className={className}>
        <span className="tabular-nums">{name(value)}</span>
        <Icon name="caret-down" className="text-[10px]" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuRadioGroup value={String(value)} onValueChange={(v) => onChange(+v)}>
          {sizes.map((v) => (
            <DropdownMenuRadioItem key={v} value={String(v)}>
              {name(v)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
