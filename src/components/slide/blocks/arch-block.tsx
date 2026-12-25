"use client";

import { useEffect, useId, useMemo, type CSSProperties, type ReactNode } from "react";
import type { Block } from "@/engine/types";
import { archDiagram, FRAME, NAME, ROLE, TILE, type Diagram } from "@/domain/arch";
import { boxIcon, tileIcon, vendorColor, type TileIcon } from "@/domain/arch/icon";
import { hexA, type Look } from "@/domain/deck/look";
import { Icon } from "@/components/common/icon";
import { loadLogos, logoUrl, useLogos } from "../arch-logos";
import { useBlockEnv } from "../render-context";

/** Inside the diagram 1em is ten of its pixels, so everything grows and shrinks with it. */
const em = (px: number) => `${px / 10}em`;
const RADIUS = 10;

/** A path along `points` with rounded corners. */
function rounded(points: [number, number][]): string {
  let d = `M${points[0].join(" ")}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [p, c, n] = [points[i - 1], points[i], points[i + 1]];
    const toward = (q: [number, number]) => {
      const len = Math.hypot(q[0] - c[0], q[1] - c[1]) || 1;
      const r = Math.min(RADIUS, len / 2);
      return `${c[0] + ((q[0] - c[0]) / len) * r} ${c[1] + ((q[1] - c[1]) / len) * r}`;
    };
    d += `L${toward(p)}Q${c.join(" ")} ${toward(n)}`;
  }
  return `${d}L${points[points.length - 1].join(" ")}`;
}

/** An ```arch fence: an architecture diagram with logos, boxes and arrows, laid out by itself. */
export function ArchBlock({ block }: { block: Block }) {
  const { look } = useBlockEnv();
  const code = (block.code ?? []).join("\n");
  const room = Math.min(block.room ?? FRAME.h, 46);
  return <ArchView code={code} look={look} size={(h) => `${Math.min(FRAME.max, room / Math.max(1, h)) * 10}cqw`} noteSize="1.2cqw" />;
}

interface ArchViewProps {
  code: string;
  look: Pick<Look, "mode" | "accent" | "fg" | "muted" | "mono">;
  /** Font size for a diagram of height `h`: ten of its pixels. It shrinks from there to fit the width. */
  size: (h: number) => string;
  /** Font size of the note about a mistake. Without it there is none. */
  noteSize?: string;
  /** Put over the picture, in the same measure (1em is ten pixels of the diagram). Not part of the picture itself. */
  overlay?: (d: Diagram) => ReactNode;
}

/** The drawing itself, on a slide or on its own (the React package's ArchDiagram). */
export function ArchView({ code, look, size, noteSize, overlay }: ArchViewProps) {
  const logos = useLogos();
  const id = useId().replace(/[^\w-]/g, "");
  const d = useMemo(() => archDiagram(code.split("\n")), [code]);
  const icons = useMemo(() => ({ nodes: d.nodes.map((n) => tileIcon(n.node)), groups: d.groups.map((g) => boxIcon(g.group)) }), [d]);
  const branded = [...icons.nodes, ...icons.groups].some((i) => i && "logo" in i);
  useEffect(() => {
    if (branded) void loadLogos();
  }, [branded]);

  const picture = (icon: TileIcon, size: number) => {
    if ("icon" in icon) return <Icon name={icon.icon} style={{ fontSize: em(size), lineHeight: 1, color: "#27272a" }} />;
    const l = logos[icon.logo];
    // Data URL, so there is nothing for next/image to optimise.
    // eslint-disable-next-line @next/next/no-img-element
    return l ? <img src={logoUrl(l)} alt="" style={{ width: em(size), height: em(size), objectFit: "contain" }} /> : null;
  };

  const dark = look.mode === "dark";
  const quiet = dark ? "#8b8b96" : "#71717a";
  const lineColor = (kind: string) => (kind === "main" ? look.accent : quiet);
  const abs = (x: number, y: number, w: number, h: number): CSSProperties => ({ position: "absolute", left: em(x), top: em(y), width: em(w), height: em(h) });
  const label: CSSProperties = { whiteSpace: "nowrap", textAlign: "center" };
  const problem = d.problems[0];

  return (
    <div style={{ fontSize: size(d.h), width: "100%" }}>
      {/* A container of its own: the diagram is never wider than its column. */}
      <div style={{ containerType: "inline-size", width: "100%" }}>
        {d.nodes.length + d.groups.length > 0 && (
          <div style={{ fontSize: `min(1em, ${1000 / d.w}cqw)`, width: "fit-content", margin: "0 auto", position: "relative" }}>
          <div role="img" aria-label={describe(d)} style={{ width: "fit-content" }}>
            <div style={{ position: "relative", width: em(d.w), height: em(d.h) }}>
              {d.groups.map((g, i) => {
                const icon = icons.groups[i];
                const color = vendorColor(icon) ?? (g.depth === 0 ? look.accent : quiet);
                return (
                  <div key={g.group.id} data-arch={g.group.id} style={{ ...abs(g.x, g.y, g.w, g.h), boxSizing: "border-box", border: `${em(1.5)} solid ${hexA(color, 0.55)}`, borderRadius: em(14), background: hexA(color, dark ? 0.06 : 0.05) }}>
                    <div style={{ position: "absolute", left: em(12), top: em(10), display: "flex", alignItems: "center", gap: em(8), height: em(26) }}>
                      {icon && <span style={{ display: "grid", placeItems: "center", width: em(26), height: em(26), borderRadius: em(6), background: "#fff", ...(dark ? {} : { boxShadow: `inset 0 0 0 ${em(1)} rgba(0,0,0,.12)` }) }}>{picture(icon, 18)}</span>}
                      <span style={{ ...label, fontSize: em(15), lineHeight: 1.4, fontWeight: 600, color: look.fg }}>{g.group.name}</span>
                    </div>
                  </div>
                );
              })}
              <svg data-export="paths" viewBox={`0 0 ${d.w} ${d.h}`} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible" }}>
                <defs>
                  {["main", "other"].map((k) => (
                    <marker key={k} id={`${id}-${k}`} viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse">
                      <path d="M0 0.8 10 5 0 9.2z" fill={lineColor(k)} />
                    </marker>
                  ))}
                </defs>
                {d.routes.map((r, i) => {
                  const head = `url(#${id}-${r.kind === "main" ? "main" : "other"})`;
                  return (
                    <path
                      key={i} data-arch-edge={r.edge} data-points={r.points.map((p) => p.join(",")).join(" ")} data-both={r.both || undefined} d={rounded(r.points)} fill="none" stroke={lineColor(r.kind)}
                      strokeWidth={r.kind === "main" ? 2.4 : 1.8} strokeDasharray={r.kind === "dashed" ? "7 5" : undefined} markerEnd={head} markerStart={r.both ? head : undefined}
                    />
                  );
                })}
              </svg>
              {d.routes.map(
                (r, i) =>
                  r.label && (
                    <div key={i} data-arch-edge={r.edge} style={{ ...abs(r.label.x, r.label.y, r.label.w, r.label.h), display: "flex", justifyContent: "center", alignItems: "center" }}>
                      <span style={{ ...label, fontFamily: look.mono, fontSize: em(ROLE.size), lineHeight: ROLE.line / ROLE.size, color: r.kind === "main" ? look.accent : look.muted }}>{r.label.text}</span>
                    </div>
                  ),
              )}
              {d.nodes.map((n, i) => (
                <div key={n.node.id} data-arch={n.node.id} style={abs(n.x, n.y, n.w, n.h)}>
                  <div
                    style={{
                      ...abs(n.cx - n.x - TILE / 2, n.cy - n.y - TILE / 2, TILE, TILE), display: "grid", placeItems: "center", borderRadius: em(15), background: "#fff",
                      boxShadow: dark ? "none" : `inset 0 0 0 ${em(1.2)} rgba(0,0,0,.13)`,
                    }}
                  >
                    {picture(icons.nodes[i], 40)}
                  </div>
                  <div style={{ position: "absolute", left: 0, right: 0, top: em(n.cy - n.y + TILE / 2 + 4) }}>
                    <div style={{ ...label, display: "flex", flexDirection: "column", alignItems: "center", fontSize: em(NAME.size), lineHeight: NAME.line / NAME.size, fontWeight: 600, color: look.fg }}>
                      {n.lines.map((l, k) => (
                        <span key={k}>{l}</span>
                      ))}
                    </div>
                    {n.node.role && (
                      <div style={{ display: "flex", justifyContent: "center" }}>
                        <span style={{ ...label, fontFamily: look.mono, fontSize: em(ROLE.size), lineHeight: ROLE.line / ROLE.size, color: look.muted }}>{n.node.role}</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
          {overlay?.(d)}
          </div>
        )}
      </div>
      {problem && noteSize && (
        <div style={{ fontSize: noteSize, lineHeight: 1.5, marginTop: ".7em", color: dark ? "#fbbf24" : "#b45309", display: "flex", alignItems: "center", justifyContent: "center", gap: ".5em", fontFamily: look.mono }}>
          <Icon name="warning" />
          <span>
            Line {problem.line + 1}: {problem.msg}
            {d.problems.length > 1 && ` (+${d.problems.length - 1} more)`}
          </span>
        </div>
      )}
    </div>
  );
}

/** What a screen reader says. */
function describe(d: ReturnType<typeof archDiagram>): string {
  const names = d.nodes.map((n) => n.node.name);
  return `Architecture diagram: ${names.join(", ")}`;
}
