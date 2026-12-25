/**
 * What the computer and the phone share is one secret, handed over in the QR code. The room they meet
 * in and the key their messages are encrypted with both come from it, so the relay in between only
 * knows the room.
 */

const enc = new TextEncoder();
const dec = new TextDecoder();

/** 128 random bits, short enough for a QR code that scans from the back row. */
export function newSecret(): string {
  return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export const isSecret = (s: string) => /^[\w-]{22}$/.test(s);

export interface Channel {
  room: string;
  key: CryptoKey;
}

export async function openChannel(secret: string): Promise<Channel> {
  const base = await crypto.subtle.importKey("raw", enc.encode(secret), "HKDF", false, ["deriveKey", "deriveBits"]);
  const from = (info: string) => ({ name: "HKDF", hash: "SHA-256", salt: enc.encode("md2slides remote"), info: enc.encode(info) });
  const room = new Uint8Array(await crypto.subtle.deriveBits(from("room"), base, 128));
  return {
    room: [...room].map((b) => b.toString(16).padStart(2, "0")).join(""),
    key: await crypto.subtle.deriveKey(from("key"), base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]),
  };
}

export type Side = "computer" | "phone";

/** Room for the largest message the relay takes (600 KB), and to spare. */
const PIECE = 500 * 1024;
const COMPRESS_FROM = 2_000;

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
  return new Uint8Array(await new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream)).arrayBuffer());
}

/**
 * A message as the frames to send: [iv 12][encrypted: flags 1, bytes]. Long ones are compressed and cut
 * in pieces. The sender's side is part of what is checked, so nobody can send a message back to its sender.
 */
export async function seal(message: unknown, key: CryptoKey, from: Side): Promise<Uint8Array[]> {
  let bytes: Uint8Array = enc.encode(JSON.stringify(message));
  const packed = bytes.length > COMPRESS_FROM;
  if (packed) bytes = await pipe(bytes, new CompressionStream("deflate-raw"));
  const frames: Uint8Array[] = [];
  for (let at = 0; at < bytes.length; at += PIECE) {
    const last = at + PIECE >= bytes.length;
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const plain = new Uint8Array([(last ? 1 : 0) | (packed ? 2 : 0), ...bytes.subarray(at, at + PIECE)]);
    const secret = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: enc.encode(from) }, key, plain);
    const frame = new Uint8Array(12 + secret.byteLength);
    frame.set(iv);
    frame.set(new Uint8Array(secret), 12);
    frames.push(frame);
  }
  return frames;
}

/** Puts the frames of one sender together again. Returns the message with its last frame. */
export function opener(key: CryptoKey, from: Side) {
  let pieces: Uint8Array[] = [];
  return async (frame: ArrayBuffer): Promise<unknown> => {
    const bytes = new Uint8Array(frame);
    const plain = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.subarray(0, 12), additionalData: enc.encode(from) }, key, bytes.subarray(12)));
    pieces.push(plain.subarray(1));
    if (!(plain[0] & 1)) return undefined;
    const whole = new Uint8Array(await new Blob(pieces as BlobPart[]).arrayBuffer());
    pieces = [];
    return JSON.parse(dec.decode(plain[0] & 2 ? await pipe(whole, new DecompressionStream("deflate-raw")) : whole));
  };
}
