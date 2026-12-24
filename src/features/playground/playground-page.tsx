"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Icon } from "@/components/common/icon";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Toaster } from "@/components/ui/sonner";
import { LandingNav } from "@/features/landing/nav";
import { useSignedIn } from "@/features/landing/use-signed-in";
import { askToSave, type Diagram } from "./draft";

/** Starts with what this browser kept, which the server can't know. */
const Playground = dynamic(() => import("./playground").then((m) => m.Playground), {
  ssr: false,
  loading: () => <div className="m-4 flex-1 animate-pulse rounded-xl bg-muted/50 motion-reduce:animate-none" aria-label="Loading the playground" />,
});

/** `/playground`: open to everyone. GitHub is only asked for when saving. */
export function PlaygroundPage() {
  const signedIn = useSignedIn();
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const save = (d: Diagram) => {
    if (!askToSave(d)) return toast.error("This browser doesn't keep data, so the diagram can't be handed over. Copy it instead.");
    if (signedIn) router.push("/app");
    else setAsking(true);
  };
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background pt-14">
      <LandingNav signedIn={signedIn} />
      <h1 className="sr-only">Architecture diagram playground</h1>
      <main className="flex min-h-0 flex-1 flex-col">
        <Playground onSave={save} />
      </main>
      <Dialog open={asking} onOpenChange={setAsking}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Sign in to save</DialogTitle>
            <DialogDescription>Your diagram becomes a slide in one of your GitHub repositories. It goes there only when you commit it. md2slides asks for access to your repositories to do that.</DialogDescription>
          </DialogHeader>
          <Button className="h-11 gap-2 bg-zinc-50 text-sm font-semibold text-zinc-950 hover:bg-zinc-200" asChild>
            {/* A server route that goes on to GitHub, not a page. */}
            <a href="/api/auth/github/login">
              <Icon name="github-logo" className="text-lg" /> Continue with GitHub
            </a>
          </Button>
          <Button variant="ghost" className="h-9 text-[13px]" onClick={() => setAsking(false)}>
            Keep playing
          </Button>
        </DialogContent>
      </Dialog>
      <Toaster theme="dark" position="bottom-center" />
    </div>
  );
}
