"use client";

import { useSyncExternalStore } from "react";

const subscribe = (on: () => void) => {
  document.addEventListener("fullscreenchange", on);
  return () => document.removeEventListener("fullscreenchange", on);
};

/** Is the page shown full screen? */
export const useFullscreen = () => useSyncExternalStore(subscribe, () => !!document.fullscreenElement, () => false);

/** The whole screen for the editor, and back. Not every place allows it (some frames don't). */
export async function toggleFullscreen() {
  if (document.fullscreenElement) await document.exitFullscreen();
  else await document.documentElement.requestFullscreen();
}
