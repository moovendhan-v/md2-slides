import { describe, expect, it } from "vitest";
import { isSecret, newSecret, openChannel, opener, seal } from "../crypto";
import { readCommand } from "../messages";

describe("phone remote messages", () => {
  it("gives both sides the same room and key, and every secret another room", async () => {
    const secret = newSecret();
    expect(isSecret(secret)).toBe(true);
    const [a, b, c] = await Promise.all([openChannel(secret), openChannel(secret), openChannel(newSecret())]);
    expect(a.room).toMatch(/^[0-9a-f]{32}$/);
    expect(b.room).toBe(a.room);
    expect(c.room).not.toBe(a.room);
    const [frame] = await seal({ do: "next" }, a.key, "phone");
    expect(await opener(b.key, "phone")(frame.buffer as ArrayBuffer)).toEqual({ do: "next" });
    await expect(opener(c.key, "phone")(frame.buffer as ArrayBuffer)).rejects.toThrow();
    // Sent back to its sender: not accepted.
    await expect(opener(a.key, "computer")(frame.buffer as ArrayBuffer)).rejects.toThrow();
  });

  it("cuts long messages in pieces the relay takes", async () => {
    const { key } = await openChannel(newSecret());
    const noise = Array.from({ length: 30 }, () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(48_000))))).join("");
    const frames = await seal({ deck: noise }, key, "computer");
    expect(frames.length).toBeGreaterThan(2);
    expect(Math.max(...frames.map((f) => f.length))).toBeLessThan(600 * 1024);
    const read = opener(key, "computer");
    const got = [];
    for (const f of frames) got.push(await read(f.buffer as ArrayBuffer));
    expect(got.slice(0, -1).every((g) => g === undefined)).toBe(true);
    expect(got.at(-1)).toEqual({ deck: noise });
  });

  it("only takes commands that make sense", () => {
    expect(readCommand({ do: "next", more: 1 })).toEqual({ do: "next" });
    expect(readCommand({ do: "goto", index: 3 })).toEqual({ do: "goto", index: 3 });
    expect(readCommand({ do: "point", at: [120, -4] })).toEqual({ do: "point", at: [100, 0] });
    expect(readCommand({ do: "point" })).toEqual({ do: "point" });
    for (const bad of [null, "next", {}, { do: "stop" }, { do: "goto", index: 1.5 }, { do: "goto", index: -1 }, { do: "point", at: [1, "2"] }]) expect(readCommand(bad)).toBeNull();
  });
});
