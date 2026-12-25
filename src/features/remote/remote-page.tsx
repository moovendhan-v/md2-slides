"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { DeckProvider } from "@/app-shell/deck-context";
import { Icon } from "@/components/common/icon";
import { TooltipProvider } from "@/components/ui/tooltip";
import { RemoteConnection, type Status } from "@/domain/remote/connection";
import { isSecret } from "@/domain/remote/crypto";
import type { Command, News, Screen } from "@/domain/remote/messages";
import type { SharePayload } from "@/domain/share/payload";
import { EngineProvider } from "@/engine/provider";
import { seedDeck } from "@/player/seed";
import { RemoteControls } from "./remote-controls";

/** Reads the secret from the address. */
export function RemotePage() {
  const [secret, setSecret] = useState<string | null>(null);
  useEffect(() => {
    const read = () => setSecret(location.hash.slice(1));
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  if (secret == null) return <Waiting title="Connecting…" busy />;
  if (!isSecret(secret))
    return (
      <Waiting icon="qr-code" title="Scan the code first">
        On the computer, open a deck, press Present and then Phone. Scan the code it shows with this phone&apos;s camera.
      </Waiting>
    );
  return <Remote key={secret} secret={secret} />;
}

export interface Now extends Screen {
  /** On this phone's clock. */
  startedAt: number;
}

function Remote({ secret }: { secret: string }) {
  const [round, setRound] = useState(0);
  const [status, setStatus] = useState<Status>("connecting");
  const [computer, setComputer] = useState<boolean | null>(null);
  const [now, setNow] = useState<Now | null>(null);
  const [deck, setDeck] = useState<SharePayload | null>(null);
  const conn = useRef<RemoteConnection | null>(null);
  const images = useRef<Record<string, string>>({});
  const text = useRef<SharePayload | null>(null);
  useWakeLock();

  useEffect(() => {
    let there = false;
    const show = () => {
      if (!text.current) return;
      const whole = { ...text.current, assets: images.current };
      seedDeck(whole);
      setDeck(whole);
    };
    const c = new RemoteConnection(secret, "phone", {
      onStatus: (s) => {
        setStatus(s);
        if (s !== "on") there = false;
      },
      onPresence: (p) => {
        setComputer(p.computer);
        // The computer came, or came back: ask what it shows.
        if (p.computer && !there) c.send({ do: "hello" } satisfies Command);
        there = p.computer;
      },
      onMessage: (m) => {
        const n = m as News;
        if ("screen" in n) setNow({ ...n.screen, startedAt: Date.now() - n.screen.elapsed });
        else if ("deck" in n) {
          text.current = n.deck;
          show();
        } else if ("images" in n) {
          images.current = n.images;
          show();
        }
      },
    });
    conn.current = c;
    return () => void c.close();
  }, [secret, round]);

  const send = useMemo(() => (c: Command) => conn.current?.send(c), []);

  if (status === "ended" || status === "replaced")
    return (
      <Waiting
        icon="plugs"
        title={status === "ended" ? "The presentation is over" : "Another phone took over"}
        action="Connect again"
        onAction={() => {
          setStatus("connecting");
          setRound((r) => r + 1);
        }}
      >
        {status === "ended" ? "The computer has been gone for a while. Present again on it, then connect." : "A remote works with up to four phones at once."}
      </Waiting>
    );
  if (computer === false || now?.presenting === false)
    return (
      <Waiting icon="presentation" title="Waiting for the presentation" busy={status !== "on"}>
        Press Present on the computer. This phone connects by itself. If the computer shows a new code, scan that one.
      </Waiting>
    );
  if (!deck || !now) return <Waiting title={status === "lost" ? "No connection. Trying again…" : "Connecting…"} busy />;
  return (
    <TooltipProvider>
      <EngineProvider fallback={<Waiting title="Loading the slides…" busy />}>
        <DeckProvider>
          <RemoteControls name={deck.name} now={now} notes={deck.opts.notes} online={status === "on"} send={send} />
        </DeckProvider>
      </EngineProvider>
    </TooltipProvider>
  );
}

function Waiting({ icon, title, busy, action, onAction, children }: { icon?: string; title: string; busy?: boolean; action?: string; onAction?: () => void; children?: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-zinc-950 p-8 text-zinc-50">
      <div role="status" className="flex max-w-xs flex-col items-center gap-3 text-center">
        {icon && (
          <span className="grid size-14 place-items-center rounded-2xl bg-zinc-900 text-2xl text-zinc-300">
            <Icon name={icon} />
          </span>
        )}
        <h1 className="flex items-center gap-2 text-lg font-semibold">
          {busy && <Icon name="circle-notch" className="animate-spin text-zinc-500" />}
          {title}
        </h1>
        {children && <p className="text-sm leading-relaxed text-zinc-400">{children}</p>}
        {action && (
          <button type="button" onClick={onAction} className="mt-2 h-12 rounded-xl bg-zinc-50 px-6 text-sm font-semibold text-zinc-950">
            {action}
          </button>
        )}
      </div>
    </div>
  );
}

/** Keeps the phone's screen on while the remote is open. */
function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let gone = false;
    const hold = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const got = await navigator.wakeLock?.request("screen");
        if (gone) void got?.release();
        else lock = got;
      } catch {
        // Not allowed, for example with a low battery.
      }
    };
    void hold();
    // The browser lets go of it when the page is hidden.
    document.addEventListener("visibilitychange", hold);
    return () => {
      gone = true;
      document.removeEventListener("visibilitychange", hold);
      void lock?.release();
    };
  }, []);
}
