import { DurableObject } from "cloudflare:workers";

/**
 * The phone remote's relay. A presenting computer and its phones meet in a room and everything one
 * sends is passed on to the other. The messages are encrypted with a key that only travels in the QR
 * code, so nothing here can read them, and nothing is stored.
 */

const ROOM = /^\/api\/remote\/([0-9a-f]{32})$/;
/** Phones that can be in a room at once. */
const PHONES = 4;
const MAX_BYTES = 600 * 1024;
/** Messages one side may send per second, on average, with some room for a deck in pieces. */
const PER_SECOND = 40;
const BURST = 200;
/** Phones wait this long for a computer that left. */
const WAIT_MS = 15 * 60_000;

/** Closed for good: the other side should not connect again by itself. */
export const CLOSE = { ended: 4001, replaced: 4002, full: 4003, flood: 4004 };

/** Answers requests for a room, and nothing (null) for every other request. */
export function remote(request, ctx) {
  const url = new URL(request.url);
  if (!url.pathname.startsWith("/api/remote/")) return null;
  const room = url.pathname.match(ROOM)?.[1];
  if (!room) return new Response("Not found", { status: 404 });
  if (request.headers.get("Upgrade") !== "websocket") return new Response("This address is for the phone remote.", { status: 426 });
  // Only pages of this site.
  const origin = request.headers.get("Origin");
  if (!origin || URL.parse(origin)?.host !== url.host) return new Response("Forbidden", { status: 403 });
  return ctx.exports.RemoteRoom.getByName(room).fetch(request);
}

export class RemoteRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    // Answered without waking the room up.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    this.budget = new Map();
  }

  open(as) {
    return this.ctx.getWebSockets(as).filter((ws) => ws.readyState === WebSocket.OPEN);
  }

  /** Tell everyone who is here. */
  tell() {
    const computer = this.open("computer");
    const phones = this.open("phone");
    const news = JSON.stringify({ computer: computer.length > 0, phones: phones.length });
    for (const ws of [...computer, ...phones]) ws.send(news);
  }

  async fetch(request) {
    const as = new URL(request.url).searchParams.get("as") === "computer" ? "computer" : "phone";
    const [client, server] = Object.values(new WebSocketPair());
    const others = this.open(as);
    this.ctx.acceptWebSocket(server, [as]);
    server.serializeAttachment(Date.now());
    if (as === "computer") {
      // The same computer after its connection dropped, or a second window that took over.
      for (const ws of others) ws.close(CLOSE.replaced, "replaced");
      await this.ctx.storage.deleteAlarm();
    } else {
      // The newest stay: an old one is often a phone that lost its connection and is back already.
      const old = others.sort((a, b) => b.deserializeAttachment() - a.deserializeAttachment()).slice(PHONES - 1);
      for (const ws of old) ws.close(CLOSE.full, "full");
      if (!this.open("computer").length) await this.expire();
    }
    this.tell();
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(ws, message) {
    if (typeof message === "string" || message.byteLength > MAX_BYTES || !this.allowed(ws)) return ws.close(CLOSE.flood, "too much");
    const from = this.ctx.getTags(ws)[0];
    for (const to of this.open(from === "computer" ? "phone" : "computer")) to.send(message);
  }

  allowed(ws) {
    const now = Date.now();
    const b = this.budget.get(ws) ?? { left: BURST, at: now };
    b.left = Math.min(BURST, b.left + ((now - b.at) / 1000) * PER_SECOND) - 1;
    b.at = now;
    this.budget.set(ws, b);
    return b.left >= 0;
  }

  async webSocketClose(ws) {
    this.budget.delete(ws);
    if (this.open("phone").length && !this.open("computer").length) await this.expire();
    this.tell();
  }

  webSocketError(ws) {
    return this.webSocketClose(ws);
  }

  async expire() {
    if ((await this.ctx.storage.getAlarm()) == null) await this.ctx.storage.setAlarm(Date.now() + WAIT_MS);
  }

  async alarm() {
    if (this.open("computer").length) return;
    for (const ws of this.open("phone")) ws.close(CLOSE.ended, "ended");
    await this.ctx.storage.deleteAll();
  }
}
