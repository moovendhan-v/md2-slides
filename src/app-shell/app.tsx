"use client";

import { AuthScreen } from "@/features/auth/auth-screen";
import { BootScreen } from "@/components/shell/boot-screen";
import { useEffect } from "react";
import { useMeQuery } from "@/hooks/use-queries";
import { useViewportWidth } from "@/hooks/use-viewport-width";
import { pref, useSession } from "@/stores/session";
import { useUi } from "@/stores/ui";
import { applyView } from "@/features/editor/views";
import { Providers } from "./providers";
import { Workspace } from "./workspace";

function Gate() {
  useViewportWidth();
  // Start with room for the slide: one large preview, with the design panel a click away.
  // Set here, not in the store, so the VS Code panel and the React package keep their defaults.
  useEffect(() => {
    const { prefs, view } = useSession.getState();
    useUi.getState().set({ customOpen: false, pagesOn: pref(prefs, "pages", true) });
    if (view) applyView(view);
  }, []);
  const me = useMeQuery();
  if (me.isPending) return <BootScreen label="Checking your GitHub session…" />;
  if (me.isError) return <BootScreen label={`Could not reach the server: ${me.error.message}`} onRetry={() => void me.refetch()} retrying={me.isFetching} />;
  return me.data.user ? <Workspace /> : <AuthScreen />;
}

/** Client application root (mounted by `src/app/page.tsx`). */
export function App() {
  return (
    <Providers>
      <div className="m2s-app contents">
        <Gate />
      </div>
    </Providers>
  );
}
