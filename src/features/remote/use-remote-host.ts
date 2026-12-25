"use client";

import { useEffect, useRef } from "react";
import { create } from "zustand";
import { useDeck } from "@/app-shell/deck-context";
import { RemoteConnection, type Status } from "@/domain/remote/connection";
import { isSecret, newSecret } from "@/domain/remote/crypto";
import { readCommand, type Command, type Screen } from "@/domain/remote/messages";
import type { SharePayload } from "@/domain/share/payload";
import { buildPayload } from "@/features/share/use-share-link";
import { presenterStep } from "@/hooks/use-presenter-keys";
import { usePresent } from "@/stores/present";
import { useUi } from "@/stores/ui";
import { phoneImages } from "./images";

/** Kept for this tab, so a phone comes back after the presentation was closed or the page reloaded. */
const KEY = "md2slides-phone";
/** A phone that keeps pointing says so every second. */
const POINTER_MS = 3_000;

interface Host {
  secret: string | null;
  status: Status;
  phones: number;
  start: () => void;
  stop: () => void;
}

function stored() {
  try {
    const s = sessionStorage.getItem(KEY) ?? "";
    return isSecret(s) ? s : null;
  } catch {
    return null;
  }
}

function store(secret: string | null) {
  try {
    if (secret) sessionStorage.setItem(KEY, secret);
    else sessionStorage.removeItem(KEY);
  } catch {
    // Without storage it lasts until the page is closed.
  }
}

export const useRemoteHost = create<Host>((set, get) => ({
  secret: null,
  status: "connecting",
  phones: 0,
  start: () => {
    if (get().secret) return;
    const secret = stored() ?? newSecret();
    store(secret);
    set({ secret, status: "connecting", phones: 0 });
  },
  stop: () => {
    store(null);
    set({ secret: null, phones: 0 });
  },
}));

const screenNow = (): Screen => {
  const p = usePresent.getState();
  return { presenting: p.active, index: p.index, click: p.click, black: p.black, elapsed: Date.now() - p.startedAt, limitMin: p.limitMin };
};

/** Connects the running presentation to the phones that scanned its code. */
export function useHostConnection(notes: boolean) {
  const { src, path, repo, deck, options } = useDeck();
  const secret = useRemoteHost((s) => s.secret);
  const conn = useRef<RemoteConnection | null>(null);
  const now = useRef({ deck, options, load: null as null | (() => Promise<{ text: SharePayload; images: Record<string, string> }>) });

  useEffect(() => {
    if (stored()) useRemoteHost.getState().start();
  }, []);

  // The deck as the phone gets it, made once per change and only when a phone asks.
  useEffect(() => {
    let made: Promise<{ text: SharePayload; images: Record<string, string> }> | undefined;
    const make = async () => {
      const { assets, ...text } = await buildPayload({ src, path, repo }, { exp: "never", notes, download: false, present: false });
      return { text, images: await phoneImages(assets) };
    };
    now.current = { deck, options, load: () => (made ??= make()) };
    if (!useRemoteHost.getState().phones) return;
    // Changed while presenting, such as a ticked box. The images are there already.
    const t = setTimeout(() => void now.current.load?.().then((d) => conn.current?.send({ deck: d.text })), 300);
    return () => clearTimeout(t);
  }, [src, path, repo, deck, options, notes]);

  useEffect(() => {
    if (!secret) return;
    let gone: ReturnType<typeof setTimeout>;
    const point = (at?: [number, number]) => {
      clearTimeout(gone);
      usePresent.setState({ pointer: at ? { x: at[0], y: at[1] } : null });
      if (at) gone = setTimeout(() => usePresent.setState({ pointer: null }), POINTER_MS);
    };
    const run = async (c: Command) => {
      const p = usePresent.getState();
      const slides = now.current.deck.slides;
      if (c.do === "hello") {
        const d = await now.current.load?.();
        if (!d) return;
        connection.send({ deck: d.text });
        connection.send({ screen: screenNow() });
        if (Object.keys(d.images).length) connection.send({ images: d.images });
        return;
      }
      if (c.do === "point") return point(c.at);
      if (c.do === "black") return p.set({ black: !p.black });
      if (c.do === "timer") return p.set({ startedAt: Date.now() });
      // The phone is in use: nothing may cover the slide.
      if (p.overview) p.set({ overview: false });
      if (useUi.getState().modal === "phone") useUi.getState().closeModal();
      if (c.do === "goto") p.goTo(Math.min(c.index, slides.length - 1));
      else presenterStep(c.do === "next" ? 1 : -1, slides, now.current.options);
    };
    const connection = new RemoteConnection(secret, "computer", {
      onStatus: (status) => {
        // Another window with this presentation took over.
        if (status === "replaced") return useRemoteHost.getState().stop();
        useRemoteHost.setState({ status, ...(status === "on" ? {} : { phones: 0 }) });
      },
      onPresence: ({ phones }) => {
        useRemoteHost.setState({ phones });
        if (!phones) point();
      },
      onMessage: (m) => {
        const c = readCommand(m);
        if (c) void run(c);
      },
    });
    conn.current = connection;
    const off = usePresent.subscribe((s, was) => {
      if (s.index !== was.index || s.click !== was.click || s.black !== was.black || s.startedAt !== was.startedAt || s.limitMin !== was.limitMin) connection.send({ screen: screenNow() });
    });
    return () => {
      off();
      point();
      conn.current = null;
      void connection.close({ screen: { ...screenNow(), presenting: false } });
      useRemoteHost.setState({ status: "connecting", phones: 0 });
    };
  }, [secret]);
}
