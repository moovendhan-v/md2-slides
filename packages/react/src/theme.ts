"use client";

import { useEffect, useState, type RefObject } from "react";

import type { StudioTheme } from "./public-types";

const media = () => (typeof matchMedia === "undefined" ? null : matchMedia("(prefers-color-scheme: dark)"));

/** Whether the host page defines shadcn colour tokens the studio can use (as real colours). */
function hostHasTokens(el: Element | null): boolean {
  if (!el || typeof CSS === "undefined") return false;
  const value = getComputedStyle(el).getPropertyValue("--background").trim();
  return !!value && CSS.supports("color", value);
}

export interface Chrome {
  dark: boolean;
  /** Use the host's colour tokens. */
  host: boolean;
}

/**
 * The studio chrome's theme: dark or light from the host page's `.dark` class, the OS or a fixed
 * choice; and with "inherit", the host's own colour tokens when it has them.
 */
export function useChrome(theme: StudioTheme, root: RefObject<HTMLElement | null>): Chrome {
  const readDark = () => {
    if (theme === "dark") return true;
    if (theme === "light") return false;
    if (theme === "system") return media()?.matches ?? false;
    const host = root.current?.parentElement ?? (typeof document === "undefined" ? null : document.body);
    return !!host?.closest(".dark");
  };
  const read = (): Chrome => ({ dark: readDark(), host: theme === "inherit" && hostHasTokens(root.current?.parentElement ?? null) });
  const [chrome, setChrome] = useState<Chrome>({ dark: theme === "dark", host: false });
  useEffect(() => {
    const update = () => setChrome((c) => {
      const n = read();
      return n.dark === c.dark && n.host === c.host ? c : n;
    });
    update();
    if (theme === "system") {
      const m = media();
      m?.addEventListener("change", update);
      return () => m?.removeEventListener("change", update);
    }
    if (theme !== "inherit") return;
    // Hosts switch themes by toggling a class on <html> or <body> (next-themes, shadcn).
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"], subtree: false });
    observer.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme]);
  return chrome;
}
