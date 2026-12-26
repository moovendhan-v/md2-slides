"use client";

import { memo, useEffect, useMemo, type MouseEvent } from "react";
import type { Slide } from "@/engine/types";
import { slideLook, type Look } from "@/domain/deck/look";
import { animCss, slideFrame } from "@/domain/deck/slide-frame";
import { slideNumber } from "@/domain/deck/paginate";
import { headSpot, titleSpot } from "@/domain/source/spots";
import { Editable, PlainEditable } from "./editable";
import { BlockEnvProvider, type SlideRenderOptions } from "./render-context";
import { BlockGroups } from "./block-groups";
import { MediaLayer } from "./media-layer";
import { CustomLayout } from "./custom-layout";
import { SlideChrome } from "./slide-chrome";
import { loadWebFont } from "./font-loader";
import { useAsset } from "./use-asset";
import { FIT_VAR, useFitToSlide } from "./use-fit";
import { useLayoutStore } from "@/stores/layouts";

interface Props {
  slide: Slide;
  index: number;
  total: number;
  look: Look;
  opts?: SlideRenderOptions;
}

const NO_OPTS: SlideRenderOptions = {};

/** Renders one slide at any size: every measure is in container query units. */
export const SlideView = memo(function SlideView({ slide: authored, index, total, look: deckLook, opts = NO_OPTS }: Props) {
  // Images given as repository paths are shown from the loaded files.
  const image = useAsset(authored.dir.image);
  const bgImage = useAsset(authored.dir.bg);
  const slide = useMemo(() => {
    const { image: i = "", bg = "" } = authored.dir;
    if (image === i && bgImage === bg) return authored;
    return { ...authored, dir: { ...authored.dir, ...(i ? { image } : {}), ...(bg ? { bg: bgImage } : {}) } };
  }, [authored, image, bgImage]);
  const look = useMemo(() => slideLook(deckLook, authored.dir), [deckLook, authored.dir]);
  useEffect(() => look.webFonts.forEach(loadWebFont), [look.webFonts]);
  const f = useMemo(() => slideFrame(slide, index, look, !!opts.animate), [slide, index, look, opts.animate]);
  const env = useMemo(() => {
    // Slides from another file are changed there.
    const own = slide.imported ? { ...opts, Text: undefined, onChoose: undefined } : opts;
    return { look: slide.dir.accent ? { ...look, accent: slide.dir.accent } : look, opts: own };
  }, [look, opts, slide.dir.accent, slide.imported]);
  /** Makes the title, kicker and text of the slide something to choose. */
  const part = (name: "title" | "kicker" | "body") =>
    env.opts.onChoose && {
      "data-part": name,
      className: "outline-2 outline-offset-[.5cqw] outline-transparent hover:outline-[rgba(96,165,250,.55)]",
      onClick: (e: MouseEvent) => {
        e.stopPropagation();
        env.opts.onChoose!({ line: slide.startLine, part: name }, index);
      },
    };
  // A slide with colours of its own keeps them.
  const styled = slide.dir.bg || slide.dir.color ? null : look.style;
  const hasBlocks = slide.groups.some((g) => g.length);
  const clicksOn = slide.dir.clicks ? slide.dir.clicks !== "false" : look.clicks;
  const { ref, fit } = useFitToSlide([slide, look, f], f.zoom);
  // An unknown `custom:` layout falls back to the regular slide instead of rendering nothing.
  const customId = useLayoutStore((s) => (f.customId && (opts.layouts?.[f.customId] ?? s.layouts[f.customId]) ? f.customId : null));
  return (
    <div style={{ containerType: "inline-size", width: "100%" }}>
      <div
        key={opts.seed}
        data-slide-frame
        style={{
          position: "relative", width: "100%", aspectRatio: look.aspect, background: f.bg, color: f.fg, fontFamily: slide.dir.font || look.font,
          overflow: "hidden", borderRadius: look.radius, boxShadow: `inset 0 0 0 1px ${look.rule}`,
        }}
      >
        {look.bar && <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: ".45cqw", minHeight: 2, background: look.accent }} />}
        {f.media && <MediaLayer m={f.media} look={look} onPick={opts.edit && opts.onMedia ? () => opts.onMedia?.(index) : undefined} />}
        {customId && <CustomLayout id={customId} slide={slide} look={look} overrides={opts.layouts} />}
        <BlockEnvProvider value={env}>
          <div
            ref={ref}
            data-slide-content={opts.edit}
            style={{
              [FIT_VAR as string]: fit, position: "absolute", inset: 0, pointerEvents: "none", zoom: f.zoom * fit, padding: f.pad, display: customId ? "none" : "flex", flexDirection: "column",
              justifyContent: f.justify, alignItems: f.align, textAlign: f.textAlign, gap: look.gap,
            }}
          >
            {slide.kicker && (
              <div
                {...part("kicker")}
                data-head=""
                style={{
                  flexShrink: 0, pointerEvents: "auto", animation: animCss(f.anim, 0, f.stagger), fontSize: "1.25cqw", letterSpacing: ".14em", textTransform: "uppercase",
                  color: env.look.accent, background: env.look.chip, padding: ".5cqw 1.1cqw", borderRadius: "99cqw", fontWeight: 600, whiteSpace: "nowrap", ...styled?.kicker,
                }}
              >
                <PlainEditable at={headSpot(slide, "kicker")} text={slide.kicker} look={env.look} />
              </div>
            )}
            {slide.title && (
              <div {...part("title")} data-head="" style={{ flexShrink: 0, pointerEvents: "auto", position: "relative", maxWidth: f.titleMax, animation: animCss(f.anim, 1, f.stagger) }}>
                <div style={{ fontFamily: look.headFont, fontSize: f.titleSize, lineHeight: 1.05, letterSpacing: look.headLs, fontWeight: look.headW, textWrap: "balance", color: f.titleColor, ...styled?.title }}>
                  <Editable at={titleSpot(slide)} text={slide.title} look={env.look} />
                </div>
              </div>
            )}
            {slide.body && (
              <div {...part("body")} data-head="" style={{ flexShrink: 0, pointerEvents: "auto", animation: animCss(f.anim, 2, f.stagger), fontSize: look.bodySize, color: look.muted, maxWidth: "74%", lineHeight: 1.4, textWrap: "pretty" }}>
                <Editable at={headSpot(slide, "body")} text={slide.body} look={env.look} />
              </div>
            )}
            {hasBlocks && <BlockGroups slide={slide} index={index} frame={f} clicksOn={clicksOn} />}
          </div>
        </BlockEnvProvider>
        <SlideChrome look={look} label={slideNumber(index)} total={total} />
      </div>
    </div>
  );
});
