"use client";

import { toast } from "sonner";
import { useDeck } from "@/app-shell/deck-context";
import { Section } from "@/components/common/controls";
import { Icon } from "@/components/common/icon";
import { Button } from "@/components/ui/button";
import { applyKit } from "@/domain/brand/kit";
import { useRepoHost } from "@/stores/repo-host";
import { useUi } from "@/stores/ui";
import { useWorkspace } from "@/stores/workspace";
import { useBrandKit } from "./use-brand-kit";

/** Brand kit controls in the Design panel. Hidden where there is no repository to keep one in. */
export function BrandSection() {
  const { repo, path, src } = useDeck();
  const host = useRepoHost((s) => s.host);
  const kit = useBrandKit(repo);
  const openModal = useUi((s) => s.openModal);
  if (!host || !repo) return null;
  if (!kit)
    return (
      <button type="button" onClick={() => openModal("brand")} className="flex items-center gap-3 rounded-lg p-3 text-left ring-1 ring-border hover:bg-muted/60">
        <Icon name="seal-check" className="text-xl text-blue-400" />
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="text-[13px] font-medium">Set up your brand kit</span>
          <span className="text-xs text-muted-foreground">Your logo, colours and fonts, in every deck</span>
        </span>
      </button>
    );
  const branded = applyKit(src, kit, path);
  const on = branded === src;
  return (
    <Section title="Brand kit" hint={on ? "In use" : undefined}>
      <div className="flex items-center gap-2 rounded-lg p-2 ring-1 ring-border">
        <span className="flex shrink-0 -space-x-1.5 pl-1">
          {[kit.accent, kit.background, kit.text].filter(Boolean).map((c, i) => (
            <span key={i} className="size-5 rounded-full ring-2 ring-background" style={{ background: c }} />
          ))}
        </span>
        <span className="flex-1" />
        <Button variant="ghost" className="h-8 px-2.5 text-xs" onClick={() => openModal("brand")}>
          Edit
        </Button>
        <Button
          className="h-8 px-2.5 text-xs"
          disabled={on}
          onClick={() => {
            useWorkspace.getState().setSource(branded);
            toast("Brand applied to this deck");
          }}
        >
          Apply to deck
        </Button>
      </div>
    </Section>
  );
}
