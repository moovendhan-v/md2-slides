import { archTokens, type ArchToken } from "@/domain/arch/highlight";
import type { Look } from "./look";

export interface ColorSeg {
  t: string;
  c: string;
}

const KW =
  /^(const|let|var|function|return|if|else|for|while|import|from|export|default|class|new|await|async|type|interface|fn|pub|use|struct|impl|def|in|of|true|false|null|undefined|match|mod)$/;
const TOKENS = /(\/\/.*|#.*$)|("[^"]*"|'[^']*'|`[^`]*`)|(\b\d+(\.\d+)?\b)|(\b[A-Za-z_]\w*(?=\())|(\b[A-Za-z_]\w*\b)|(\s+)|(.)/g;

function push(out: ColorSeg[], t: string, c: string) {
  const last = out[out.length - 1];
  if (last && last.c === c) last.t += t;
  else out.push({ t, c });
}

/** Syntax colours for code blocks inside slides. */
export function highlightCode(line: string, look: Look): ColorSeg[] {
  const C =
    look.mode === "dark"
      ? { kw: "#c084fc", str: "#86efac", num: "#fbbf24", com: "#71717a", fn: "#60a5fa" }
      : { kw: "#7c3aed", str: "#15803d", num: "#b45309", com: "#71717a", fn: "#2563eb" };
  const out: ColorSeg[] = [];
  for (const m of line.matchAll(TOKENS)) {
    const t = m[0];
    const c = m[1] ? C.com : m[2] ? C.str : m[3] ? C.num : m[5] ? C.fn : m[6] && KW.test(t) ? C.kw : look.fg;
    push(out, t, c);
  }
  return out.length ? out : [{ t: " ", c: look.fg }];
}

// Editor colours are CSS variables with the dark theme as fallback, so a light studio (the React
// package) can swap them.
const MD = {
  h: "var(--m2s-hl-fafafa, #fafafa)", k: "var(--m2s-hl-fbbf24, #fbbf24)", f: "var(--m2s-hl-c084fc, #c084fc)", c: "var(--m2s-hl-4ade80, #4ade80)", q: "var(--m2s-hl-2dd4bf, #2dd4bf)", b: "var(--m2s-hl-60a5fa, #60a5fa)",
  t: "var(--m2s-hl-67e8f9, #67e8f9)", m: "var(--m2s-hl-52525b, #52525b)", n: "var(--m2s-hl-f472b6, #f472b6)", tx: "var(--m2s-hl-d4d4d8, #d4d4d8)", v: "var(--m2s-hl-fb923c, #fb923c)",
};

function markdownSegs(t: string, inFrontMatter: boolean): ColorSeg[] {
  const l = t.trimStart();
  if (l === "---" || l === "|||") return [{ t, c: MD.m }];
  if (/^#{1,2}\s/.test(l)) return [{ t, c: MD.h }];
  if (/^#{3,6}\s/.test(l)) return [{ t, c: "var(--m2s-hl-e4e4e7, #e4e4e7)" }];
  if (/^\^\s/.test(l)) return [{ t, c: MD.k }];
  if (l.startsWith(":::")) {
    const sp = t.indexOf(" ");
    return [{ t: sp < 0 ? t : t.slice(0, sp), c: MD.f }, { t: sp < 0 ? "" : t.slice(sp), c: "var(--m2s-hl-a78bfa, #a78bfa)" }];
  }
  if (l.startsWith("```")) return [{ t, c: MD.c }];
  if (l.startsWith("> [!")) return [{ t, c: "var(--m2s-hl-fbbf24, #fbbf24)" }];
  if (l.startsWith(">") || /^[—–]\s/.test(l)) return [{ t, c: MD.q }];
  if (l.startsWith("|")) return [{ t, c: MD.t }];
  if (l.startsWith("<!--")) return [{ t, c: MD.m }];
  if (/^note:/i.test(l)) return [{ t, c: MD.n }];
  if (l.startsWith("![")) return [{ t, c: "var(--m2s-hl-f9a8d4, #f9a8d4)" }];
  const li = t.match(/^(\s*(?:[-*]|\d+\.)\s(?:\[[ x]\]\s)?)(.*)$/i);
  if (li && /^([-*]|\d+\.)\s/.test(l)) {
    return [{ t: li[1], c: MD.b }, ...li[2].split(/(\|)/).map((p) => ({ t: p, c: p === "|" ? MD.m : MD.tx }))];
  }
  return [{ t, c: /^\w[\w-]*:\s/.test(l) && inFrontMatter ? "var(--m2s-hl-93c5fd, #93c5fd)" : "var(--m2s-hl-a1a1aa, #a1a1aa)" }];
}

/** Colour one line of deck Markdown for the editor overlay. */
export function highlightMarkdown(t: string, inFrontMatter: boolean): ColorSeg[] {
  const out: ColorSeg[] = [];
  for (const s of markdownSegs(t, inFrontMatter)) {
    for (const p of s.t.split(/(\$\{\w+\})/)) if (p) out.push({ t: p, c: /^\$\{/.test(p) ? MD.v : s.c });
  }
  return out.length ? out : [{ t: " ", c: MD.tx }];
}

const ARCH: Record<ArchToken, string> = {
  name: MD.t, box: MD.f, short: "var(--m2s-hl-93c5fd, #93c5fd)", icon: MD.n, role: "var(--m2s-hl-a1a1aa, #a1a1aa)", arrow: MD.q, main: MD.b, dashed: MD.v,
  label: MD.k, keyword: MD.f, mark: "var(--m2s-hl-71717a, #71717a)", comment: "var(--m2s-hl-71717a, #71717a)",
};
const CODE = { kw: MD.f, str: MD.c, num: MD.k, com: "var(--m2s-hl-71717a, #71717a)", fn: MD.b, fg: MD.tx };

function codeSegs(line: string): ColorSeg[] {
  const out: ColorSeg[] = [];
  for (const m of line.matchAll(TOKENS)) push(out, m[0], m[1] ? CODE.com : m[2] ? CODE.str : m[3] ? CODE.num : m[5] ? CODE.fn : m[6] && KW.test(m[0]) ? CODE.kw : CODE.fg);
  return out.length ? out : [{ t: " ", c: CODE.fg }];
}

/** Colour one line of an architecture diagram. */
export function highlightArch(line: string): ColorSeg[] {
  const out: ColorSeg[] = [];
  for (const [s, k] of archTokens(line)) push(out, s, ARCH[k]);
  return out.length ? out : [{ t: " ", c: MD.tx }];
}

/**
 * Colour deck Markdown, line by line. Unlike `highlightMarkdown` it knows which lines are inside a
 * ``` block: architecture diagrams get their own colours, and other code isn't read as Markdown.
 */
export function highlightDeck(lines: string[], frontMatterEnd = 0): ColorSeg[][] {
  let fence: { mark: string; arch: boolean } | null = null;
  return lines.map((t, i) => {
    const l = t.trim();
    if (fence) {
      if (l.startsWith(fence.mark) && !l.replaceAll("`", "")) fence = null;
      else if (!fence.arch) return codeSegs(t);
      else return highlightArch(t);
    } else {
      const open = l.match(/^(`{3,})\s*([\w-]*)[^`]*$/);
      if (open) fence = { mark: open[1], arch: /^arch(itecture)?$/i.test(open[2]) };
    }
    return highlightMarkdown(t, i > 0 && i < frontMatterEnd);
  });
}

/** Colour HTML + Mustache template code. */
export function highlightTemplateHtml(line: string): ColorSeg[] {
  const out: ColorSeg[] = [];
  const REGEX = /(\{\{[#^/]?\w+\}\})|(<!--[\s\S]*?-->)|(<\/?[A-Za-z0-9-]+)|([\w:-]+(?==))|("[^"]*"|'[^']*')|([<>/=])|(\s+)|([^<>{}"'\s=]+)/g;
  for (const m of line.matchAll(REGEX)) {
    const t = m[0];
    let c = "var(--m2s-hl-e4e4e7, #e4e4e7)";
    if (m[1]) c = "var(--m2s-hl-f472b6, #f472b6)";
    else if (t.startsWith("<!--")) c = "var(--m2s-hl-71717a, #71717a)";
    else if (m[3]) c = "var(--m2s-hl-60a5fa, #60a5fa)";
    else if (m[4]) c = "var(--m2s-hl-c084fc, #c084fc)";
    else if (m[5]) c = "var(--m2s-hl-4ade80, #4ade80)";
    else if (m[6]) c = "var(--m2s-hl-94a3b8, #94a3b8)";
    push(out, t, c);
  }
  return out.length ? out : [{ t: " ", c: "var(--m2s-hl-e4e4e7, #e4e4e7)" }];
}

/** Colour JSON config code. */
export function highlightJson(line: string): ColorSeg[] {
  const out: ColorSeg[] = [];
  const REGEX = /("(?:\\.|[^"\\])*"(?=\s*:))|("(?:\\.|[^"\\])*")|(\b(true|false|null|\d+(?:\.\d+)?)\b)|([{}[\],:])|(\s+)|([^"{}[\],:\s]+)/g;
  for (const m of line.matchAll(REGEX)) {
    const t = m[0];
    let c = "var(--m2s-hl-e4e4e7, #e4e4e7)";
    if (m[1]) c = "var(--m2s-hl-60a5fa, #60a5fa)";
    else if (m[2]) c = "var(--m2s-hl-4ade80, #4ade80)";
    else if (m[3]) c = "var(--m2s-hl-fbbf24, #fbbf24)";
    else if (m[5]) c = "var(--m2s-hl-71717a, #71717a)";
    push(out, t, c);
  }
  return out.length ? out : [{ t: " ", c: "var(--m2s-hl-e4e4e7, #e4e4e7)" }];
}

