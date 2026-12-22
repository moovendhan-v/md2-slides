"use client";

import { useEffect, useRef, useState } from "react";
import type { Block } from "@/engine/types";
import { useBlockEnv } from "../render-context";
import { loadKaTeX } from "./katex-loader";
import { sanitizeMath } from "@/lib/sanitize";


/** Renders a :::math block — block-display LaTeX via KaTeX. */
export function MathBlock({ block }: { block: Block }) {
  const { look } = useBlockEnv();
  const latex = (block.text ?? block.rows?.join("\n") ?? "").trim();
  const displayMode = (block.args?.style ?? "block") !== "inline";
  const [html, setHtml] = useState<string>("");
  const [error, setError] = useState<string>("");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!latex) return;
    setError("");
    loadKaTeX()
      .then((katex) => {
        try {
          const out = katex.renderToString(latex, {
            displayMode,
            throwOnError: true,
            output: "html",
          });
          setHtml(out);
        } catch (e) {
          setError(String(e).replace(/^.*?:/, "").trim());
        }
      })
      .catch((e: Error) => setError(e.message));
  }, [latex, displayMode]);

  if (error) {
    return (
      <div
        style={{
          padding: "1.8cqw 2.2cqw",
          borderRadius: look.r,
          background: "rgba(248,113,113,.08)",
          boxShadow: "inset 0 0 0 1px rgba(248,113,113,.3)",
          fontFamily: look.mono,
          fontSize: "1.3cqw",
          color: "#f87171",
        }}
      >
        ⚠ LaTeX error: {error}
      </div>
    );
  }

  if (!html) {
    return (
      <div style={{ height: "6cqw", display: "grid", placeItems: "center", color: look.muted, fontSize: "1.3cqw" }}>
        Rendering math…
      </div>
    );
  }

  return (
    <div
      ref={ref}
      className="m2s-math"
      style={{
        display: "flex",
        justifyContent: "center",
        padding: displayMode ? "1.5cqw 0" : "0",
        fontSize: displayMode ? "2.4cqw" : "inherit",
        color: look.fg,
        overflowX: "auto",
      }}
      // KaTeX output, run through DOMPurify (no scripts or handlers).
      dangerouslySetInnerHTML={{ __html: sanitizeMath(html) }}
    />
  );
}
