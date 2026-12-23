"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { EngineProvider } from "@/engine/provider";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { BootScreen } from "@/components/shell/boot-screen";
import { isSignedOut } from "@/services/git/github-provider";
import { ServicesProvider } from "./services";

/** Retry once, but not a 401: the server has already cleared the session, so a retry only hides the reason. */
const retry = (failures: number, error: Error) => failures < 1 && !isSignedOut(error);

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false, retry } } }));
  return (
    <QueryClientProvider client={client}>
      <TooltipProvider delayDuration={300}>
        <EngineProvider fallback={<BootScreen label="Loading slide engine…" />}>
          <ServicesProvider>{children}</ServicesProvider>
        </EngineProvider>
        <Toaster theme="dark" position="bottom-center" />
      </TooltipProvider>
    </QueryClientProvider>
  );
}
