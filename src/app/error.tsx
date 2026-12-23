"use client";

import { useEffect } from "react";
import { Icon } from "@/components/common/icon";
import { Button } from "@/components/ui/button";
import { reportCrash } from "@/lib/crash/send";

/** Shown in place of a page that crashed. */
export default function PageError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => reportCrash(error, true), [error]);
  return (
    <div role="alert" className="grid min-h-dvh place-items-center bg-zinc-950 p-6 text-zinc-100">
      <div className="flex max-w-sm flex-col items-center gap-4 text-center">
        <Icon name="warning" className="text-3xl text-amber-400" />
        <h1 className="text-lg font-semibold">Something went wrong</h1>
        <p className="text-sm text-zinc-400">Try again, or reload the page. If you were editing, the draft in this browser is offered to you when you come back.</p>
        <div className="flex gap-2">
          <Button onClick={retry}>Try again</Button>
          <Button variant="outline" onClick={() => location.reload()}>
            Reload page
          </Button>
        </div>
      </div>
    </div>
  );
}
