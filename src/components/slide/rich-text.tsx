import { memo } from "react";
import type { Look } from "@/domain/deck/look";
import { rich } from "@/domain/deck/rich";
import { Icon } from "@/components/common/icon";
import { useSlideOptions } from "./render-context";

/** Renders inline Markdown (bold, marks, code, links, :icons:). */
export const RichText = memo(function RichText({ text, look }: { text?: string; look: Look }) {
  const links = useSlideOptions()?.links;
  return (
    <>
      {rich(text, look).map((s, i) =>
        s.kind === "icon" ? (
          <Icon key={i} name={s.icon} style={{ color: s.color, verticalAlign: "-.1em" }} />
        ) : links && s.href ? (
          <a key={i} href={s.href} target="_blank" rel="noopener noreferrer" style={{ ...s.style, cursor: "pointer" }} onClick={(e) => e.stopPropagation()}>
            {s.t}
          </a>
        ) : (
          <span key={i} style={s.style}>
            {s.t}
          </span>
        ),
      )}
    </>
  );
});
