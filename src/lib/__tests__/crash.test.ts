import { describe, expect, it } from "vitest";
import { describeCrash, ownFrames, parseCrash } from "../crash/report";

const at = { origin: "https://x.test", pathname: "/v", userAgent: "Mozilla/5.0 Chrome/140.0.0.0 Safari/537.36", version: "abc1234", fatal: false };
const crash = (e: Error, stack = "") => {
  e.stack = `${e.name}: ${e.message}\n${stack}`;
  return describeCrash(e, at);
};
const named = (name: string, message: string) => Object.assign(new Error(message), { name });

describe("crash reports", () => {
  it("never carry deck content", () => {
    const secret = "Zebra";
    const errors = [
      new SyntaxError(`Unexpected token '#', "# ${secret} plan" is not valid JSON`),
      new TypeError(`Failed to parse URL from ${secret}`.replace("URL from", "URL: from")),
      new TypeError(`Cannot read properties of undefined (reading '${secret} plan')`),
      new TypeError(`can't access property "x", "${secret}" is null`),
      new TypeError(`Invalid value "${secret} says "hi"" given`),
      new TypeError(`Failed to fetch dynamically imported module: https://x.test/${secret}.js`),
      new RangeError(`Bad\n${secret}`),
      new Error(`KaTeX parse error: Expected '}', got 'EOF' at end of input: ${secret}`),
      new Error(`Minified React error #418; visit https://react.dev/errors/418?args[]=${secret} for more`),
      named(`${secret} error`, secret),
    ];
    for (const e of errors) expect(JSON.stringify(crash(e, `    at f (https://x.test/v#${secret}:1:2)\n${secret}@nowhere`)), e.message).not.toContain(secret);
  });

  it("say what went wrong and where", () => {
    const r = crash(new TypeError("Cannot read properties of undefined (reading 'title')"), "    at new Deck (https://x.test/_next/static/chunks/12-ab.js?v=1:1:200)\n    at https://x.test/_next/static/chunks/9.js:3:4");
    expect(r).toEqual({ name: "TypeError", message: "Cannot read properties of undefined (title)", stack: ["Deck 12-ab.js:1:200", " 9.js:3:4"], page: "v", version: "abc1234", browser: "Chrome 140", fatal: false });
    expect(parseCrash(JSON.parse(JSON.stringify(r)))).toEqual(r);
    expect(crash(new Error("Minified React error #418; x")).message).toBe("React error #418");
  });

  it("read Firefox, Safari and engine frames, and only the site's own", () => {
    const stack = ["render@https://x.test/_next/a.js:1:2", "@https://x.test/_next/b.js:3:4", "    at parse (https://x.test/wasm/slide_engine_bg.wasm:wasm-function[12]:0x1f)", "    at x (chrome-extension://abc/c.js:1:1)", "    at y (https://other.test/_next/a.js:1:1)"].join("\n");
    expect(ownFrames(stack, at.origin)).toEqual(["render a.js:1:2", " b.js:3:4", "parse slide_engine_bg.wasm:wasm-function[12]:0x1f"]);
  });

  it("are refused by the server in any other shape", () => {
    const good = crash(new TypeError("x is not a function"));
    expect(parseCrash(good)).toEqual(good);
    for (const bad of [null, "x", {}, { ...good, message: "see https://spam.test" }, { ...good, stack: ["hello world"] }, { ...good, page: "secret" }, { ...good, name: "a b" }, { ...good, fatal: "yes" }]) expect(parseCrash(bad)).toBeNull();
    expect(parseCrash({ ...good, extra: "deck" })).toEqual(good);
  });
});
