import { crashKey, parseCrash } from "@/lib/crash/report";
import { notify } from "@/server/notify";
import { clientIp, rateLimit } from "@/server/rate-limit";

export const runtime = "nodejs";

const MINUTE = 60_000;
const MAX_BYTES = 4096;

/** Crash reports from the browser. Open to anyone, so it takes only well-formed reports, and few of them. */
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (origin && URL.parse(origin)?.host !== req.headers.get("host")) return new Response(null, { status: 403 });
  if (rateLimit(`crash:${clientIp(req)}`, 10, 10 * MINUTE)) return new Response(null, { status: 429 });
  const text = await req.text();
  let body: unknown = null;
  try {
    if (text.length <= MAX_BYTES) body = JSON.parse(text);
  } catch {}
  const crash = parseCrash(body);
  if (!crash) return new Response(null, { status: 400 });

  // Always in the server's log; an alert once an hour for the same crash, and never a flood of them.
  console.error("client crash", JSON.stringify(crash));
  if (!rateLimit(`crash-alert:${crashKey(crash)}`, 1, 60 * MINUTE) && !rateLimit("crash-alerts", 20, 60 * MINUTE)) {
    notify("error", crash.fatal ? "The app crashed" : "Error in the app", {
      error: [crash.name, crash.message].filter(Boolean).join(": "),
      page: crash.page,
      browser: crash.browser,
      version: crash.version,
      ...(crash.stack.length ? { stack: crash.stack.slice(0, 6).join("\n") } : {}),
    });
  }
  return new Response(null, { status: 204 });
}
