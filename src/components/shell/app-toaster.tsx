"use client";

import { Toaster } from "@/components/ui/sonner";
import { useUi } from "@/stores/ui";

/** Messages at the bottom, above the row of pages and the status bar when they are there. */
export function AppToaster({ theme = "dark" }: { theme?: "dark" | "light" }) {
  const bottom = useUi((s) => (s.view !== "editor" ? 24 : s.pagesOn ? 176 : 52));
  return <Toaster theme={theme} position="bottom-center" offset={{ bottom }} mobileOffset={{ bottom }} />;
}
