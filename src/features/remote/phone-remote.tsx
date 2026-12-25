"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Icon } from "@/components/common/icon";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tool } from "@/features/present/presenter-toolbar";
import { usePresent } from "@/stores/present";
import { useUi } from "@/stores/ui";
import { QrCode } from "./qr-code";
import { useHostConnection, useRemoteHost } from "./use-remote-host";

/** The presenter's "Phone" button: shows a code, and the phone that scans it controls the slides. */
export function PhoneRemote({ notes }: { notes: boolean }) {
  useHostConnection(notes);
  const phones = useRemoteHost((s) => s.phones);
  const open = useUi((s) => s.modal === "phone");
  return (
    <>
      <Tool
        icon="device-mobile"
        label={phones > 1 ? `${phones} phones` : phones ? "Connected" : "Phone"}
        tip="Use your phone as a remote"
        active={phones > 0}
        onClick={() => {
          useRemoteHost.getState().start();
          useUi.getState().openModal("phone");
        }}
      />
      <Dialog open={open} onOpenChange={(o) => !o && useUi.getState().closeModal()}>
        <DialogContent className="border-zinc-800 bg-zinc-950 sm:max-w-md">{open && <Connect />}</DialogContent>
      </Dialog>
    </>
  );
}

function Connect() {
  const { secret, status, phones, start, stop } = useRemoteHost();
  const [another, setAnother] = useState(false);
  const close = useUi((s) => s.closeModal);
  const url = secret ? `${location.origin}/remote#${secret}` : "";

  if (phones && !another)
    return (
      <>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Icon name="check-circle" className="text-lg text-green-400" />
            {phones > 1 ? `${phones} phones are connected` : "Your phone is connected"}
          </DialogTitle>
          <DialogDescription>Next, back, your notes, the clock and a laser pointer are on the phone. This screen can show the slide alone.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            className="flex-1 gap-1.5"
            onClick={() => {
              usePresent.getState().set({ slideOnly: true });
              if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.().catch(() => undefined);
              close();
            }}
          >
            <Icon name="frame-corners" /> Show only the slide
          </Button>
          <Button variant="outline" className="flex-1 border-zinc-800" onClick={close}>
            Keep this view
          </Button>
        </div>
        <div className="flex justify-between text-xs text-zinc-400">
          <button type="button" className="hover:text-zinc-100" onClick={() => setAnother(true)}>
            Add another phone
          </button>
          <button
            type="button"
            className="hover:text-zinc-100"
            onClick={() => {
              stop();
              close();
              toast("Phone disconnected. Its code no longer works.");
            }}
          >
            Disconnect
          </button>
        </div>
      </>
    );

  return (
    <>
      <DialogHeader>
        <DialogTitle>Use your phone as a remote</DialogTitle>
        <DialogDescription>Scan the code with your phone&apos;s camera and open the link. No app and no sign-in needed.</DialogDescription>
      </DialogHeader>
      {secret ? (
        <div className="flex flex-col items-center gap-3">
          <QrCode url={url} label="QR code that connects your phone" className="size-56 rounded-xl bg-white" />
          <p role="status" className="flex items-center gap-2 text-[13px] text-zinc-300">
            <Icon name={status === "lost" ? "warning" : "circle-notch"} className={status === "lost" ? "text-amber-400" : "animate-spin text-zinc-500"} />
            {status === "lost" ? "No connection to md2slides. Trying again…" : status === "on" ? (another ? "Waiting for the next phone…" : "Waiting for your phone…") : "Getting ready…"}
          </p>
          <button
            type="button"
            className="flex items-center gap-1.5 text-xs text-zinc-400 hover:text-zinc-100"
            onClick={() => navigator.clipboard?.writeText(url).then(() => toast("Link copied"), () => toast("Copy failed"))}
          >
            <Icon name="copy" /> Copy the link instead
          </button>
        </div>
      ) : (
        <Button onClick={start}>Make a new code</Button>
      )}
      <p className="text-[11px] leading-relaxed text-zinc-500">
        Whoever scans the code can change the slides and see the deck, so don&apos;t leave it on the projector. Everything is encrypted between this computer and the phone, and nothing is stored.
      </p>
    </>
  );
}
