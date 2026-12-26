"use client";

import type { HTMLAttributes } from "react";
import type { Slide } from "@/engine/types";
import { animCss, type SlideFrame } from "@/domain/deck/slide-frame";
import { useBlockEnv } from "./render-context";
import { blockComponent } from "./blocks/registry";

/** In the editor a block shows where it is under the pointer. */
const HOVER = "outline-2 outline-offset-[.6cqw] outline-transparent hover:outline-[rgba(96,165,250,.55)] focus-visible:outline-[rgba(96,165,250,.9)]";

/** The row and column of the block that was hit. */
const hit = (el: Element) => {
  const at = (name: string) => {
    const v = el.closest(`[${name}]`)?.getAttribute(name);
    return v == null ? undefined : +v;
  };
  return { row: at("data-row"), col: at("data-col") };
};

/** Column groups (split by `|||`) with per-block animation, reveal and edit overlay. */
export function BlockGroups({ slide, index, frame, clicksOn }: { slide: Slide; index: number; frame: SlideFrame; clicksOn: boolean }) {
  const { look, opts } = useBlockEnv();
  const { anim, stagger, blockGap, columnGap, columns } = frame;
  let order = 0;
  return (
    <div style={{ flexShrink: 0, pointerEvents: "auto", display: "flex", flexWrap: columns.length ? "nowrap" : "wrap", gap: `2.4cqw ${columnGap}`, alignItems: "stretch", marginTop: ".6cqw", alignSelf: "stretch", textAlign: "left" }}>
      {slide.groups
        .filter((g) => g.length)
        .map((g, gi) => (
          <div key={gi} data-column={opts.onChoose && gi} style={{ flex: `${columns[gi] ?? 1} 1 0`, minWidth: columns.length ? 0 : "24%", display: "flex", flexDirection: "column", gap: blockGap, borderRadius: look.r }}>
            {g.map((b, k) => {
              const i = order++;
              const shown = !clicksOn || opts.clicks == null || i < opts.clicks;
              const C = blockComponent(b.type);
              const line = (b.source ?? b).line;
              return (
                <div
                  // Not by its line: a line added further up would play its entrance again.
                  key={k + b.type}
                  data-nth={i}
                  data-kind={b.type}
                  {...(opts.onChoose && {
                    "data-block": line,
                    className: HOVER,
                    // Reached with Tab where one slide is shown, not in a list of many.
                    tabIndex: opts.animate ? 0 : undefined,
                    role: "group",
                    "aria-label": b.type,
                    onClick: (e) => {
                      e.stopPropagation();
                      const el = e.target as Element;
                      // Beside the text, but it is the only one there: that is the one meant.
                      const texts = el.closest("[data-spot]") ? [] : el.querySelectorAll<HTMLElement>("[data-spot]");
                      if (texts.length === 1) texts[0].click();
                      else opts.onChoose!({ line, ...hit(el) }, index);
                    },
                    onKeyDown: (e) => {
                      if (e.key !== "Enter" || e.target !== e.currentTarget) return;
                      e.preventDefault();
                      const text = e.currentTarget.querySelector<HTMLElement>("[data-spot]");
                      if (text) text.click();
                      else opts.onChoose!({ line }, index);
                    },
                  } satisfies HTMLAttributes<HTMLDivElement> & { "data-block": number })}
                  style={{
                    opacity: shown ? 1 : 0, translate: shown ? "0 0" : "0 1.6cqw", transition: "opacity .35s ease, translate .35s ease",
                    animation: animCss(anim, i + 3, stagger), position: "relative", minWidth: 0, borderRadius: look.r,
                    cursor: opts.onChoose && "pointer",
                  }}
                >
                  {C ? <C block={b} /> : null}
                </div>
              );
            })}
          </div>
        ))}
    </div>
  );
}
