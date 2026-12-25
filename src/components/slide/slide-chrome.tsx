"use client";

/* eslint-disable @next/next/no-img-element -- the deck's own logo */
import { isImage } from "@/domain/deck/assets";
import type { Look } from "@/domain/deck/look";
import { useAsset } from "./use-asset";

function Logo({ look }: { look: Look }) {
  const src = useAsset(look.logo);
  if (isImage(look.logo))
    return src ? <img src={src} alt="" style={{ position: "absolute", right: "4cqw", top: "2.4cqw", height: "3.4cqw", maxWidth: "18cqw", objectFit: "contain", objectPosition: "right center" }} /> : null;
  return (
    <div style={{ position: "absolute", right: "4cqw", top: "3cqw", fontSize: "1.3cqw", fontWeight: 700, letterSpacing: ".02em", color: look.fg, opacity: 0.8, fontFamily: look.headFont }}>
      {look.logo}
    </div>
  );
}

/** Footer, logo and slide counter drawn over every slide. */
export function SlideChrome({ look, label, total }: { look: Look; label: string; total: number }) {
  return (
    <>
      {look.footer && (
        <div style={{ position: "absolute", left: "6.4cqw", bottom: "3.2cqw", display: "flex", gap: "1.2cqw", alignItems: "center", fontSize: "1.2cqw", color: look.muted }}>
          <span style={{ width: "2.4cqw", height: ".2cqw", minHeight: 1, background: look.accent }} />
          <span>{look.footer}</span>
        </div>
      )}
      {look.logo && <Logo look={look} />}
      {look.nums && (
        <div
          style={{
            position: "absolute", right: "4cqw", bottom: "2.8cqw", fontSize: "1.15cqw", color: look.muted, fontFamily: look.mono,
            padding: ".3cqw .9cqw", borderRadius: ".6cqw", boxShadow: `inset 0 0 0 1px ${look.rule}`,
            // A style may have a drawing here.
            background: look.style ? look.bgSolid : undefined,
          }}
        >
          {label} / {String(total).padStart(2, "0")}
        </div>
      )}
    </>
  );
}
