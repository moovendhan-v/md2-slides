"use client";

/* eslint-disable @next/next/no-img-element -- the logo is a data URL or the user's own address */
import { useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useDeck } from "@/app-shell/deck-context";
import { Icon } from "@/components/common/icon";
import { ToggleRow } from "@/components/common/controls";
import { SlideView } from "@/components/slide/slide-view";
import { DeckFileProvider, useAsset } from "@/components/slide/use-asset";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { applyKit, BRAND_PATH, EMPTY_KIT, isHex, kitJson, type BrandKit } from "@/domain/brand/kit";
import { isImage } from "@/domain/deck/assets";
import { deckOptions, buildLook } from "@/domain/deck/look";
import { cleanFont, POPULAR_FONTS } from "@/domain/deck/web-fonts";
import { useEngine } from "@/engine/provider";
import { readImageFile } from "@/lib/image-file";
import { useRepoHost } from "@/stores/repo-host";
import { useUi } from "@/stores/ui";
import { fileKey, useWorkspace } from "@/stores/workspace";
import { useBrandKit } from "./use-brand-kit";

const SAMPLE = "^ Quarterly review\n# Your brand, on every slide\nHeadings, text and cards use your colours and fonts.\n\n:::cards\n- rocket | Launch | Ready for customers\n- chart-line-up | Growth | Up 24% this quarter\n:::\n";

/** Set the logo, colours and fonts that a repository's decks share. */
export function BrandDialog() {
  const open = useUi((s) => s.modal === "brand");
  const close = useUi((s) => s.closeModal);
  const active = useDeck();
  const browsing = useUi((s) => s.repoView);
  const inEditor = useUi((s) => s.view === "editor");
  const repo = (inEditor && active.repo) || browsing || active.repo;
  const kit = useBrandKit(repo);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto border-zinc-800 bg-zinc-950 sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Brand kit</DialogTitle>
          <DialogDescription>
            Shared by every deck in {repo.split("/")[1] || "this repository"}, and by everyone who works on it.
          </DialogDescription>
        </DialogHeader>
        {/* Starts again from the saved kit whenever it changes or the dialog opens. */}
        {open && <BrandForm key={`${repo}:${JSON.stringify(kit)}`} repo={repo} saved={kit} openDeck={inEditor && active.repo === repo ? active.path : ""} onDone={close} />}
      </DialogContent>
    </Dialog>
  );
}

function BrandForm({ repo, saved, openDeck, onDone }: { repo: string; saved: BrandKit | null; openDeck: string; onDone: () => void }) {
  const engine = useEngine();
  const [kit, setKit] = useState<BrandKit>(saved ?? EMPTY_KIT);
  /** A newly chosen logo file, stored in the repository on save. */
  const [logoData, setLogoData] = useState("");
  const [applyOpen, setApplyOpen] = useState(!saved);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<BrandKit>) => setKit((k) => ({ ...k, ...patch }));
  const deckPaths = useWorkspace((s) => s.paths[repo]);
  const decks = useMemo(() => (deckPaths ?? []).filter((p) => /^decks\/.*\.md$/i.test(p)), [deckPaths]);

  const preview = useMemo(() => {
    const shown = logoData ? { ...kit, logo: logoData } : kit;
    const deck = engine.parse(applyKit(`---\ntitle: Preview\nnums: false\n---\n${SAMPLE}`, shown, "preview.md"));
    return { slide: deck.slides[0], look: buildLook(deckOptions(deck.meta)) };
  }, [engine, kit, logoData]);

  const save = () => {
    const ws = useWorkspace.getState();
    if (logoData) ws.putFile(fileKey(repo, kit.logo), logoData);
    ws.putFile(fileKey(repo, BRAND_PATH), kitJson(kit));
  };
  const saveAndClose = () => {
    save();
    if (openDeck && applyOpen) useWorkspace.getState().updateSource((src) => applyKit(src, kit, openDeck));
    toast.success("Brand kit saved. Push your changes to share it.");
    onDone();
  };
  const applyToAll = async () => {
    setBusy(true);
    save();
    const host = useRepoHost.getState().host;
    let done = 0;
    const failed: string[] = [];
    for (const path of decks) {
      const key = fileKey(repo, path);
      const src = await host?.readText(key).catch(() => null);
      if (src == null) failed.push(path);
      else {
        // Read again: the deck may have been edited while others were loading.
        const now = useWorkspace.getState().files[key] ?? src;
        useWorkspace.getState().putFile(key, applyKit(now, kit, path));
        done++;
      }
    }
    setBusy(false);
    if (failed.length) toast.warning(`Applied to ${done} decks. Could not open ${failed.join(", ")}.`, { duration: 10_000 });
    else toast.success(`Brand applied to ${done} ${done === 1 ? "deck" : "decks"}. Review and push the changes.`);
    onDone();
  };

  return (
    <>
      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <LogoField
            repo={repo}
            value={kit.logo}
            data={logoData}
            onText={(logo) => (setLogoData(""), set({ logo }))}
            onFile={(data, ext) => (setLogoData(data), set({ logo: `assets/brand-logo.${ext}` }))}
          />
          <Group title="Colours">
            <ColourField label="Accent" value={kit.accent} onChange={(accent) => set({ accent: accent || EMPTY_KIT.accent })} />
            <ColourField label="Background" value={kit.background} placeholder="Theme" fallback="#09090b" onChange={(background) => set({ background })} />
            <ColourField label="Text" value={kit.text} placeholder="Theme" fallback="#fafafa" onChange={(text) => set({ text })} />
          </Group>
          <Group title="Fonts">
            <FontField label="Headings" value={kit.headingFont} onChange={(headingFont) => set({ headingFont })} />
            <FontField label="Body" value={kit.bodyFont} onChange={(bodyFont) => set({ bodyFont })} />
            <p className="text-[11px] text-muted-foreground">Pick one or type the name of any Google Font.</p>
          </Group>
          <Group title="Footer">
            <Input value={kit.footer} aria-label="Footer" placeholder="Acme · Confidential" onChange={(e) => set({ footer: e.target.value })} className="h-9 border-zinc-800 text-[13px]" />
          </Group>
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          <div className="pointer-events-none overflow-hidden rounded-lg ring-1 ring-zinc-800" inert>
            {preview.slide && (
              // As a file at the root, so the logo's path in the kit resolves.
              <DeckFileProvider value={fileKey(repo, "preview.md")}>
                <SlideView slide={preview.slide} index={0} total={1} look={preview.look} />
              </DeckFileProvider>
            )}
          </div>
          <ToggleRow label="Use in new decks" sub="Decks you create start with this brand" checked={kit.auto} onChange={(auto) => set({ auto })} />
          {openDeck && <ToggleRow label="Apply to the open deck" sub={openDeck} checked={applyOpen} onChange={setApplyOpen} />}
        </div>
      </div>
      <DialogFooter>
        {decks.length > 0 && (
          <Button variant="outline" className="border-zinc-800 sm:mr-auto" disabled={busy} onClick={() => void applyToAll()} title="Decks in the decks folder">
            {busy && <Icon name="circle-notch" className="animate-spin" />} Save and apply to all {decks.length} {decks.length === 1 ? "deck" : "decks"}
          </Button>
        )}
        <Button variant="outline" className="border-zinc-800" onClick={onDone}>
          Cancel
        </Button>
        <Button className="font-semibold" disabled={busy || !repo} onClick={saveAndClose}>
          Save brand kit
        </Button>
      </DialogFooter>
    </>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-[13px] font-medium">{title}</h3>
      {children}
    </section>
  );
}

function LogoField({ repo, value, data, onText, onFile }: { repo: string; value: string; data: string; onText: (v: string) => void; onFile: (data: string, ext: string) => void }) {
  const isPicture = !!data || isImage(value);
  return (
    <Group title="Logo">
      <div className="flex items-center gap-2">
        {isPicture ? (
          <span className="grid h-14 min-w-0 flex-1 place-items-center rounded-lg bg-[repeating-conic-gradient(#3f3f46_0_25%,#52525b_0_50%)] bg-[length:12px_12px] p-2">
            <DeckFileProvider value={fileKey(repo, "preview.md")}>
              <LogoPicture value={data || value} />
            </DeckFileProvider>
          </span>
        ) : (
          <Input value={value} aria-label="Logo text or image address" placeholder="Text, or an image address" onChange={(e) => onText(e.target.value)} className="h-9 border-zinc-800 text-[13px]" />
        )}
        <label className="flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-zinc-800 px-3 text-[13px] focus-within:ring-2 focus-within:ring-ring hover:bg-zinc-900">
          <Icon name="upload-simple" /> {isPicture ? "Replace" : "Upload"}
          <input
            type="file"
            accept="image/png,image/jpeg,image/svg+xml,image/webp"
            className="sr-only"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              try {
                const img = await readImageFile(file);
                onFile(img.dataUrl, img.ext);
              } catch (err) {
                toast.error((err as Error).message);
              }
            }}
          />
        </label>
        {isPicture && (
          <Button variant="ghost" size="icon" className="size-9" aria-label="Remove logo" title="Remove logo" onClick={() => onText("")}>
            <Icon name="x" />
          </Button>
        )}
      </div>
    </Group>
  );
}

function LogoPicture({ value }: { value: string }) {
  const src = useAsset(value);
  return src ? <img src={src} alt="Your logo" className="max-h-10 max-w-full object-contain" /> : <Icon name="circle-notch" className="animate-spin" />;
}

function ColourField({ label, value, placeholder, fallback = "#60a5fa", onChange }: { label: string; value: string; placeholder?: string; fallback?: string; onChange: (v: string) => void }) {
  const [text, setText] = useState(value);
  const commit = (v: string) => {
    setText(v);
    const hex = v && !v.startsWith("#") ? `#${v}` : v;
    if (!hex || isHex(hex)) onChange(hex.toLowerCase());
  };
  return (
    <div className="flex items-center gap-2">
      <span className="w-24 shrink-0 text-xs text-muted-foreground">{label}</span>
      <input type="color" aria-label={`${label} colour`} value={isHex(value) ? value : fallback} onChange={(e) => commit(e.target.value)} className="h-9 w-11 shrink-0 cursor-pointer rounded-md border border-zinc-800 bg-transparent p-1" />
      <Input value={text} aria-label={`${label} colour code`} placeholder={placeholder} maxLength={7} onChange={(e) => commit(e.target.value.trim())} className="h-9 border-zinc-800 font-mono text-[13px]" />
      {placeholder && value && (
        <Button variant="ghost" size="icon" className="size-9 shrink-0" aria-label={`Use the theme's ${label.toLowerCase()} colour`} title="Use the theme's colour" onClick={() => commit("")}>
          <Icon name="x" />
        </Button>
      )}
    </div>
  );
}

function FontField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [text, setText] = useState(value);
  return (
    <label className="flex items-center gap-2">
      <span className="w-24 shrink-0 text-xs text-muted-foreground">{label}</span>
      <Input
        value={text}
        list="brand-fonts"
        placeholder="Theme font"
        onChange={(e) => {
          setText(e.target.value);
          // Picked from the list or cleared: show it now. Typed names load when the field is left.
          if (!e.target.value || POPULAR_FONTS.includes(e.target.value)) onChange(e.target.value);
        }}
        onBlur={() => onChange(cleanFont(text))}
        className="h-9 border-zinc-800 text-[13px]"
      />
      <datalist id="brand-fonts">
        {POPULAR_FONTS.map((f) => (
          <option key={f} value={f} />
        ))}
      </datalist>
    </label>
  );
}
