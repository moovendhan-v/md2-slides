"use client";

import { useEffect } from "react";
import { reportCrash } from "@/lib/crash/send";
import "./globals.css";

/** Replaces the whole document when even the root layout failed. */
export default function GlobalError({ error }: { error: unknown }) {
  useEffect(() => reportCrash(error, true), [error]);
  return (
    <html lang="en" className="dark">
      <body className="grid min-h-dvh place-items-center bg-zinc-950 p-6 text-center text-sm text-zinc-300">
        <title>Something went wrong</title>
        <div role="alert" className="flex flex-col items-center gap-4">
          <h1 className="text-lg font-semibold text-zinc-100">Something went wrong</h1>
          <button type="button" onClick={() => location.reload()} className="rounded-lg bg-zinc-800 px-4 py-2 font-medium hover:bg-zinc-700">
            Reload page
          </button>
        </div>
      </body>
    </html>
  );
}
