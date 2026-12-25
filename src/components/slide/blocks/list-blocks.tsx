"use client";

import { listStart } from "@/domain/deck/queries";
import type { HTMLAttributes } from "react";
import type { Block } from "@/engine/types";
import type { Look } from "@/domain/deck/look";
import { isImage } from "@/domain/deck/assets";
import { cardGrid } from "@/domain/deck/card-grid";
import { QUOTE_SIZE } from "@/domain/deck/measure";
import { Icon } from "@/components/common/icon";
import { isQuote, listLevels, listText, quoteCells, rowCells, rowColor, rowOptions } from "@/domain/deck/rows";
import { cellSpot, pieces, rowIndex } from "@/domain/source/spots";
import { Editable, PlainEditable } from "../editable";
import { useBlockEnv } from "../render-context";
import { useAsset } from "../use-asset";
import { onColor, surface } from "./styles";

export function ListBlock({ block }: { block: Block }) {
  const { look, opts } = useBlockEnv();
  const style = block.args?.style || "dot";
  const boxed = style === "boxed";
  const isCheck = style === "check";
  const rows = block.rows ?? [];
  // A list that goes on from the slide before goes on counting.
  const all = (block.source ?? block).rows ?? [];
  const first = listStart(block.source ?? block);
  const levels = listLevels(all);
  return (
    <div style={{ display: "grid", gridTemplateColumns: boxed && rows.length > 3 ? "repeat(2,minmax(0,1fr))" : "1fr", gap: boxed ? "1.2cqw" : `${1.3 * look.sp}cqw` }}>
      {rows.map((r, k) => {
        const done = /^\s*[-*]\s+\[x\]/i.test(r);
        const chk = /^\s*[-*]\s+\[[ x]\]/i.test(r);
        const on = isCheck && (!chk || done);
        const text = listText(r);
        const { level, n } = levels[rowIndex(block, k)] ?? { level: 0, n: k + 1 };
        // Under a numbered item, only what is numbered itself.
        const numbered = style === "number" && (!level || /^\s*\d/.test(r));
        const color = rowColor(rowOptions(r), look.accent);
        const filled = boxed ? onColor(look, rowOptions(r)) : { look, fill: undefined };
        return (
          <div
            key={k}
            data-row={rowIndex(block, k)}
            style={{
              display: "flex", gap: "1.4cqw", alignItems: "center", fontSize: level ? `calc(${look.bulletSize} * .88)` : look.bulletSize, lineHeight: 1.35, borderRadius: look.r,
              ...(level ? { marginLeft: `${level * 2.8}cqw`, marginTop: boxed ? 0 : "-.4cqw" } : {}),
              ...(boxed ? surface(look.card, { padding: "1.4cqw 1.8cqw", ...(filled.fill ? { background: filled.fill, boxShadow: "none" } : {}) }) : {}),
            }}
          >
            {(style === "dot" || boxed || (style === "number" && !numbered)) && (
              <span style={{ width: level ? ".6cqw" : ".8cqw", height: level ? ".6cqw" : ".8cqw", borderRadius: "50%", background: level ? look.muted : filled.look.accent, flex: "none", transform: "translateY(-.25cqw)" }} />
            )}
            {(isCheck || numbered) && (
              <span
                {...(isCheck && opts.onCheck ? {
                  role: "checkbox", tabIndex: 0, "aria-checked": on, "aria-label": text, title: on ? "Untick" : "Tick",
                  onClick: (e) => { e.stopPropagation(); opts.onCheck!(block, k); },
                  onKeyDown: (e) => { if (e.key !== " " && e.key !== "Enter") return; e.preventDefault(); e.stopPropagation(); opts.onCheck!(block, k); },
                } satisfies HTMLAttributes<HTMLSpanElement> : {})}
                style={{
                  // Above the layer that makes the whole block clickable in the editor.
                  ...(isCheck && opts.onCheck ? { position: "relative", zIndex: 4, cursor: "pointer" } : {}),
                  flex: "none", minWidth: "2.8cqw", height: "2.8cqw", borderRadius: ".7cqw", display: "grid", placeItems: "center",
                  fontSize: "1.35cqw", fontWeight: 600, fontFamily: look.mono,
                  background: isCheck ? (on ? look.accent : "transparent") : look.chip,
                  color: isCheck ? look.bgSolid : look.accent,
                  boxShadow: isCheck && !on ? `inset 0 0 0 .15cqw ${look.muted}` : "none",
                }}
              >
                {isCheck ? (on ? "✓" : "") : level ? n : first + n - 1}
              </span>
            )}
            <span style={{ color: boxed ? filled.look.fg : (color ?? (isCheck && chk && !done ? look.muted : look.fg)) }}>
              <Editable at={cellSpot(block, k)} text={text} look={filled.look} hint="Text" />
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function StatsBlock({ block }: { block: Block }) {
  const { look: base } = useBlockEnv();
  const style = block.args?.style || "boxed";
  const boxed = style !== "plain";
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "2cqw" }}>
      {(block.rows ?? []).map((r, i) => {
        const [v, l, d] = rowCells(r);
        // Without a box the colour is the number's own.
        const { fill, look } = boxed && style !== "big" ? onColor(base, rowOptions(r)) : { fill: undefined, look: base };
        const color = fill ? undefined : rowColor(rowOptions(r), look.accent);
        return (
          <div
            key={i}
            data-row={i}
            style={{
              flex: "1 1 0", minWidth: "20%", display: "flex", flexDirection: "column", gap: ".8cqw", borderRadius: look.r,
              padding: boxed ? "2.4cqw" : 0, ...(boxed ? surface(look.card) : {}), ...(fill ? { background: fill, boxShadow: "none", color: look.fg } : {}),
            }}
          >
            {style === "bar" && <div style={{ width: "4cqw", height: ".35cqw", borderRadius: "1cqw", background: look.accent, marginBottom: ".6cqw" }} />}
            <div
              style={{
                fontSize: style === "big" ? "7cqw" : "5.2cqw", letterSpacing: "-.04em", fontWeight: 700, lineHeight: 1,
                color: color ?? (style === "big" ? look.accent : look.fg), fontFamily: look.headFont,
              }}
            >
              <PlainEditable at={cellSpot(block, i, 0)} text={v} look={look} hint="0" />
            </div>
            <div style={{ fontSize: "1.6cqw", color: look.muted }}>
              <PlainEditable at={cellSpot(block, i, 1)} text={l ?? ""} look={look} hint="Label" />
            </div>
            {d && (
              <div style={{ alignSelf: "flex-start", fontSize: "1.2cqw", fontWeight: 600, fontFamily: look.mono, padding: ".3cqw .8cqw", borderRadius: "99cqw", color: look.accent, background: look.chip }}>
                <PlainEditable at={cellSpot(block, i, 2)} text={d} look={look} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Two marks, drawn the same in every font. */
function QuoteMark({ color, size }: { color: string; size: string }) {
  return (
    <svg viewBox="0 0 32 24" aria-hidden style={{ width: size, height: `calc(${size} * .75)`, flex: "none", display: "block" }}>
      <path d="M13 1C5 3 1 9 1 16a6 6 0 1 0 6-6c.6-3 3-5.5 6-6.5Zm17 0c-8 2-12 8-12 15a6 6 0 1 0 6-6c.6-3 3-5.5 6-6.5Z" fill={color} />
    </svg>
  );
}

const initials = (name: string) => name.split(/\s+/).filter((w) => /^[\p{L}\p{N}]/u.test(w)).slice(0, 2).map((w) => [...w][0]).join("").toUpperCase();

/** Who said it: their picture, an icon, or their initials. */
function Face({ face, name, look }: { face: string; name: string; look: Look }) {
  const picture = isImage(face);
  const src = useAsset(picture ? face : "");
  const plain = !face || face === "user";
  return (
    <div style={{ width: "4.6cqw", height: "4.6cqw", borderRadius: "50%", overflow: "hidden", flex: "none", display: "grid", placeItems: "center", background: look.chip, color: look.accent, fontSize: "1.6cqw", fontWeight: 600 }}>
      {picture && src ? (
        // eslint-disable-next-line @next/next/no-img-element -- any address the deck gives
        <img src={src} alt={name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      ) : plain && initials(name) ? (
        initials(name)
      ) : (
        <Icon name={plain || picture ? "user" : face} style={{ fontSize: "2.3cqw" }} />
      )}
    </div>
  );
}

function QuoteCard({ block, k, row, look, lines, large }: { block: Block; k: number; row: string; look: Look; lines: boolean; large: boolean }) {
  const { from, face, who, text } = quoteCells(row);
  const [name, role] = pieces(who);
  return (
    <>
      <QuoteMark color={lines || look.bgSolid === rowColor(rowOptions(row), look.accent) ? look.accent : look.muted} size={large ? "4cqw" : "3cqw"} />
      <div style={{ fontSize: `${large ? QUOTE_SIZE * 1.5 : QUOTE_SIZE}cqw`, lineHeight: 1.3, fontWeight: lines ? 500 : 600, letterSpacing: "-.015em", fontFamily: look.headFont, color: look.fg, flex: 1, textWrap: "pretty" }}>
        <Editable at={cellSpot(block, k, from + 1)} text={text} look={look} hint="What they said" />
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: "1.2cqw", minWidth: 0 }}>
        <Face face={face} name={name} look={look} />
        <div style={{ display: "flex", flexDirection: "column", gap: ".1cqw", minWidth: 0, lineHeight: 1.35 }}>
          <div style={{ fontSize: "1.6cqw", fontWeight: 600, color: look.fg }}>
            <Editable at={cellSpot(block, k, from, 0)} text={name} look={look} hint="Name" />
          </div>
          <div style={{ fontSize: "1.4cqw", color: look.muted }}>
            <Editable at={cellSpot(block, k, from, 1)} text={role} look={look} hint="Role" />
          </div>
        </div>
      </div>
    </>
  );
}

export function CardsBlock({ block }: { block: Block }) {
  const { look: base } = useBlockEnv();
  const s = block.args?.style || (base.glass ? "glass" : "grid");
  const rows = block.rows ?? [];
  const { cols, cards } = cardGrid(block);
  const glassy = s === "glass" || base.glass;
  const bg = s === "outline" ? "transparent" : s === "glass" && !base.glass ? (base.mode === "dark" ? "rgba(255,255,255,.06)" : "rgba(255,255,255,.6)") : glassy || base.style ? base.card.bg : base.panel;
  const ring = s === "outline" ? `inset 0 0 0 1px ${base.rule}` : glassy ? (s === "glass" && !base.glass ? `inset 0 0 0 1px ${base.ink}.14)` : base.card.ring) : base.style ? base.card.ring : `inset 0 0 0 1px ${base.rule}`;
  const quote = isQuote(block);
  // Quotes beside each other without boxes, a line between them.
  const lines = s === "quoteLines";
  const mixed = cards.some((c) => c.w > 1 || c.h > 1);
  return (
    <div style={{ display: "grid", gridTemplateColumns: `repeat(${cols},minmax(0,1fr))`, gap: lines ? "2.4cqw 0" : "1.8cqw", ...(mixed ? { gridAutoFlow: "dense" } : {}) }}>
      {rows.map((row, k) => {
        const [icon, title, text] = rowCells(row);
        const { fill, look } = onColor(base, rowOptions(row));
        const { w, h } = cards[k];
        const large = mixed && w * h > 1;
        const bare = lines && !fill;
        const first = lines && !mixed && k % cols === 0;
        return (
          <div
            key={k}
            data-row={k}
            style={{
              position: "relative", display: "flex", flexDirection: s === "iconLeft" ? "row" : "column", gap: quote ? "1.6cqw" : "1.4cqw", padding: bare ? `.4cqw 2.4cqw .4cqw ${first ? 0 : "2.4cqw"}` : "2.4cqw",
              borderRadius: bare ? 0 : look.r, background: fill ?? (lines ? "transparent" : bg), color: fill && look.fg, overflow: "hidden", minWidth: 0,
              boxShadow: fill ? "none" : lines ? (first ? "none" : `inset 1px 0 0 ${look.rule}`) : ring, backdropFilter: glassy && !fill && !lines ? "blur(1.4cqw) saturate(1.4)" : "none",
              ...(w > 1 ? { gridColumn: `span ${Math.min(w, cols)}` } : {}), ...(h > 1 ? { gridRow: `span ${h}` } : {}),
            }}
          >
            {quote ? (
              <QuoteCard block={block} k={k} row={row} look={look} lines={lines} large={large} />
            ) : (
              <>
                {s === "accent" && <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: ".4cqw", background: look.accent }} />}
                {s === "numbered" ? (
                  <div style={{ fontSize: "3.4cqw", lineHeight: 1, fontWeight: 600, fontFamily: look.headFont, color: look.accent, letterSpacing: "-.03em" }}>
                    {String(k + 1).padStart(2, "0")}
                  </div>
                ) : icon ? (
                  <div
                    style={{
                      width: "4.4cqw", height: "4.4cqw", borderRadius: "1.1cqw", display: "grid", placeItems: "center", flex: "none",
                      background: s === "accent" ? look.accent : look.chip, color: s === "accent" ? look.bgSolid : look.accent,
                    }}
                  >
                    <Icon name={icon} style={{ fontSize: "2.3cqw" }} />
                  </div>
                ) : null}
                <div style={{ display: "flex", flexDirection: "column", gap: ".6cqw", minWidth: 0, ...(large && s !== "iconLeft" ? { marginTop: "auto" } : {}) }}>
                  <div style={{ fontSize: large ? "2.8cqw" : "2cqw", fontWeight: 600, letterSpacing: "-.01em", fontFamily: look.headFont, ...(large ? { lineHeight: 1.2 } : {}) }}>
                    <Editable at={cellSpot(block, k, 1)} text={title ?? ""} look={look} hint="Title" />
                  </div>
                  <div style={{ fontSize: large ? "1.9cqw" : "1.55cqw", lineHeight: 1.45, color: look.muted }}>
                    <Editable at={cellSpot(block, k, 2)} text={text ?? ""} look={look} hint="Text" />
                  </div>
                </div>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
