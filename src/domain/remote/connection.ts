import { openChannel, opener, seal, type Side } from "./crypto";

export type Status = "connecting" | "on" | "lost" | "ended" | "replaced";

export interface Presence {
  computer: boolean;
  phones: number;
}

interface Handlers {
  onStatus: (s: Status) => void;
  onPresence: (p: Presence) => void;
  onMessage: (m: unknown) => void;
}

/** Said by the relay (worker/relay.js): the connection is not coming back by itself. */
const FOR_GOOD: Record<number, Status> = { 4001: "ended", 4002: "replaced", 4003: "replaced" };
const PING_MS = 15_000;
const PONG_MS = 4_000;

/**
 * One side's connection to the room of a secret. Comes back by itself when it drops: phones lose theirs
 * every time the screen locks.
 */
export class RemoteConnection {
  private ws: WebSocket | null = null;
  private closed = false;
  private tries = 0;
  private timer?: ReturnType<typeof setTimeout>;
  private pong?: ReturnType<typeof setTimeout>;
  private ping?: ReturnType<typeof setInterval>;
  private channel: ReturnType<typeof openChannel>;
  /** Encrypting takes a different time for every message; this keeps them in order. */
  private sending: Promise<unknown> = Promise.resolve();

  constructor(secret: string, private side: Side, private on: Handlers) {
    this.channel = openChannel(secret);
    window.addEventListener("online", this.wake);
    document.addEventListener("visibilitychange", this.wake);
    void this.connect();
  }

  send(message: unknown) {
    const ws = this.ws;
    this.sending = this.sending
      .then(async () => {
        const frames = await seal(message, (await this.channel).key, this.side);
        for (const f of frames) if (ws?.readyState === WebSocket.OPEN) ws.send(f as BufferSource);
      })
      .catch(() => undefined);
  }

  /** `last` is still sent. */
  async close(last?: unknown) {
    if (this.closed) return;
    if (last !== undefined) this.send(last);
    this.closed = true;
    window.removeEventListener("online", this.wake);
    document.removeEventListener("visibilitychange", this.wake);
    await this.sending;
    this.drop();
  }

  private drop() {
    clearTimeout(this.timer);
    clearTimeout(this.pong);
    clearInterval(this.ping);
    const ws = this.ws;
    this.ws = null;
    ws?.close();
  }

  /** The screen is on again, or the network is back: check at once instead of waiting. */
  private wake = () => {
    if (this.closed || document.visibilityState === "hidden") return;
    if (this.ws?.readyState === WebSocket.OPEN) this.check();
    else if (this.ws?.readyState !== WebSocket.CONNECTING) {
      this.tries = 0;
      void this.connect();
    }
  };

  /** A dead connection often still looks open. */
  private check() {
    this.ws?.send("ping");
    clearTimeout(this.pong);
    this.pong = setTimeout(() => this.again(), PONG_MS);
  }

  private again() {
    this.drop();
    if (this.closed) return;
    this.on.onStatus("lost");
    this.timer = setTimeout(() => void this.connect(), Math.min(5_000, 300 * 2 ** this.tries++));
  }

  private async connect() {
    this.drop();
    const { room, key } = await this.channel;
    // Closed, or connected by another call, in the meantime.
    if (this.closed || this.ws) return;
    const ws = new WebSocket(`${location.protocol === "http:" ? "ws" : "wss"}://${location.host}/api/remote/${room}?as=${this.side}`);
    ws.binaryType = "arraybuffer";
    this.ws = ws;
    const read = opener(key, this.side === "phone" ? "computer" : "phone");
    let reading: Promise<unknown> = Promise.resolve();
    // Some networks never answer at all.
    this.pong = setTimeout(() => ws === this.ws && this.again(), 10_000);
    ws.onopen = () => {
      if (ws !== this.ws) return;
      clearTimeout(this.pong);
      this.tries = 0;
      this.ping = setInterval(() => this.check(), PING_MS);
      this.on.onStatus("on");
    };
    ws.onmessage = (e: MessageEvent<string | ArrayBuffer>) => {
      if (ws !== this.ws) return;
      if (e.data === "pong") return clearTimeout(this.pong);
      if (typeof e.data === "string") return this.on.onPresence(JSON.parse(e.data) as Presence);
      const frame = e.data;
      reading = reading
        .then(() => read(frame))
        // Not from someone with the code.
        .catch(() => undefined)
        .then((m) => {
          if (m !== undefined && !this.closed) this.on.onMessage(m);
        });
    };
    ws.onclose = (e) => {
      if (ws !== this.ws) return;
      const end = FOR_GOOD[e.code];
      if (!end) return this.again();
      this.drop();
      this.closed = true;
      this.on.onStatus(end);
    };
  }
}
