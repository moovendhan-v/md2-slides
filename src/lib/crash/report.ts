/**
 * What a crash report may contain. Reports must never carry anything from a deck, and error messages
 * can: parsers quote their input. So a report has no free text; the browser builds it from the parts
 * below and the server refuses anything of another shape.
 */
export interface CrashReport {
  /** Error type, e.g. `TypeError`. */
  name: string;
  /** Only for error types raised by the browser itself, without the parts that can hold data. */
  message: string;
  /** Places in the app's own scripts: `function file.js:line:column`. */
  stack: string[];
  /** Which part of the site: `app`, `v` (share links) or `home`. */
  page: string;
  /** Commit the site was built from. */
  version: string;
  /** Browser and its major version. */
  browser: string;
  /** The page was replaced by the error screen. */
  fatal: boolean;
}

const PAGES = ["app", "v", "home", "other"];
const FRAME = /^[\w.$<>]{0,60} [\w.-]{1,80}\.(?:js|wasm):[\w[\]-]{1,30}:\w{1,12}$/;
const MAX_FRAMES = 12;

/** Thrown by the browser about the code, not by a parser about its input. */
const FROM_BROWSER = new Set(["TypeError", "ReferenceError", "RangeError", "RuntimeError"]);

function safeMessage(name: string, message: string): string {
  // Production React numbers its errors; the rest of the message can quote text from the page.
  const react = message.match(/^Minified React error #(\d+)/);
  if (react) return `React error #${react[1]}`;
  if (/^Loading (CSS )?chunk/.test(message)) return "Loading chunk failed";
  if (!FROM_BROWSER.has(name)) return "";
  // `reading 'title'` names a property in the code; any other quoted part may be data, as may what follows a colon.
  const property = message.match(/\((?:reading|setting) '([\w$]{1,40})'\)$/)?.[1];
  const line = message
    .split("\n")[0]
    .replace(/:\s.*$/, "")
    .replace(/\s*\((?:reading|setting) .*$/, "")
    .replace(/(["'`“‘]).*["'`”’]/, "…")
    .replace(/["'`“‘].*$/, "…")
    .replace(/\S*[/\\]\S*/g, "…");
  return (property ? `${line} (${property})` : line).replace(/[^\w\s.,()#$…-]/g, "").slice(0, 160).trim();
}

/** The frames in scripts of this site, in the formats of Chromium (`at f (url:1:2)`) and Firefox/Safari (`f@url:1:2`). */
export function ownFrames(stack: string, origin: string): string[] {
  const out: string[] = [];
  for (const line of stack.split("\n")) {
    const m = line.match(/^\s*(?:at (?:async )?(?:(.+?) \()?|([^@]*)@)(https?:\/\/[^\s)]+?|wasm:\/\/\S+?):((?:wasm-function\[\d+\]|\d+)):(\w+)\)?$/);
    if (!m) continue;
    const [, chromium, other, url, at, col] = m;
    if (!url.startsWith(`${origin}/_next/`) && !url.startsWith(`${origin}/wasm/`) && !url.startsWith("wasm://")) continue;
    const file = url.startsWith("wasm://") ? "engine.wasm" : url.replace(/[?#].*$/, "").split("/").pop()!;
    const fn = (chromium ?? other ?? "").replace(/^new /, "").replace(/[^\w.$<>]/g, "").slice(0, 60);
    const frame = `${fn} ${file}:${at}:${col}`;
    if (FRAME.test(frame)) out.push(frame);
  }
  return out.slice(0, MAX_FRAMES);
}

function browserOf(ua: string): string {
  for (const [name, pattern] of [["Edge", /Edg\/(\d+)/], ["Firefox", /Firefox\/(\d+)/], ["Chrome", /Chrome\/(\d+)/], ["Safari", /Version\/(\d+).*Safari/]] as const) {
    const v = ua.match(pattern)?.[1];
    if (v) return `${name} ${v}`;
  }
  return "Other";
}

export function describeCrash(error: unknown, at: { origin: string; pathname: string; userAgent: string; version: string; fatal: boolean }): CrashReport {
  const e = error instanceof Error ? error : null;
  const name = e && /^\w{1,40}$/.test(e.name) ? e.name : "Error";
  const first = at.pathname.split("/")[1];
  return {
    name,
    message: safeMessage(name, e?.message ?? ""),
    stack: ownFrames(e?.stack ?? "", at.origin),
    page: !first ? "home" : PAGES.includes(first) ? first : "other",
    version: at.version,
    browser: browserOf(at.userAgent),
    fatal: at.fatal,
  };
}

/** The report in `body`, or null if it is not exactly one. The route is public, so nothing else gets through. */
export function parseCrash(body: unknown): CrashReport | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const text = (v: unknown, pattern: RegExp): v is string => typeof v === "string" && pattern.test(v);
  const { name, message, stack, page, version, browser, fatal } = b;
  if (!text(name, /^\w{1,40}$/) || !text(message, /^[\w\s.,()#$…-]{0,200}$/) || !text(version, /^\w{1,12}$/) || !text(browser, /^\w{1,10}( \d{1,4})?$/)) return null;
  if (typeof page !== "string" || !PAGES.includes(page) || typeof fatal !== "boolean") return null;
  if (!Array.isArray(stack) || stack.length > MAX_FRAMES || !stack.every((f) => text(f, FRAME))) return null;
  return { name, message, stack: stack as string[], page, version, browser, fatal };
}

/** The same crash has the same key, whoever has it. */
export const crashKey = (r: CrashReport) => [r.name, r.message, r.stack[0] ?? "", r.version].join("|");
