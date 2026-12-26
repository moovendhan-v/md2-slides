"use client";

import { Icon } from "@/components/common/icon";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { appLinks, type AppId } from "@/lib/apps";

const LOOK: Record<AppId, [icon: string, tile: string]> = {
  hub: ["squares-four", "bg-zinc-700 text-white"],
  docs: ["file-text", "bg-amber-500 text-zinc-950"],
  slides: ["presentation", "bg-blue-600 text-white"],
  arch: ["tree-structure", "bg-violet-600 text-white"],
};

/** The other apps, as entries of a menu. */
export function AppItems() {
  return appLinks(window.location.hostname).map(({ id, name, makes, url }) => (
    <DropdownMenuItem key={id} asChild className="gap-2.5 py-1.5">
      <a href={url} aria-current={id === "slides" ? "true" : undefined}>
        <span className={`grid size-7 shrink-0 place-items-center rounded-md ${LOOK[id][1]}`}><Icon name={LOOK[id][0]} className="text-current" /></span>
        <span className="min-w-0 flex-1">{name}</span>
        <span className="text-xs text-muted-foreground">{id === "slides" ? "You are here" : makes}</span>
      </a>
    </DropdownMenuItem>
  ));
}

/** In the top left corner. Md2Magic puts its own, which knows about its sign-in, in the same place. */
export function AppSwitcher() {
  return (
    <span data-md2magic-slot="" className="flex shrink-0 items-center has-[md2magic-switcher]:[&>button]:hidden">
      <DropdownMenu>
        <DropdownMenuTrigger aria-label="Switch app" title="Switch app" className="grid size-8 place-items-center rounded-lg text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-blue-500 aria-expanded:bg-accent aria-expanded:text-foreground">
          <Icon name="squares-four" className="text-lg" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64"><AppItems /></DropdownMenuContent>
      </DropdownMenu>
    </span>
  );
}
