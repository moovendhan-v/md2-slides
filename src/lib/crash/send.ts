import { crashKey, describeCrash } from "./report";

/** Off when the user turned crash reports off in their profile. Read directly: this runs before the app does. */
function allowed(): boolean {
  try {
    const saved = JSON.parse(localStorage.getItem("md2slides-prefs") ?? "{}") as { state?: { prefs?: Record<string, boolean> } };
    return saved.state?.prefs?.crashReports !== false;
  } catch {
    return true;
  }
}

const MAX_PER_VISIT = 5;
const sent = new Set<string>();

/** Report a crash of the app (see `CrashReport` for all that is sent). Never throws. */
export function reportCrash(error: unknown, fatal = false) {
  try {
    if (!allowed()) return;
    const report = describeCrash(error, {
      origin: location.origin,
      pathname: location.pathname,
      userAgent: navigator.userAgent,
      version: process.env.NEXT_PUBLIC_VERSION || "dev",
      fatal,
    });
    // Without a place in our scripts it comes from a browser extension or says nothing we can act on.
    if (!fatal && !report.stack.length) return;
    const key = `${crashKey(report)}|${fatal}`;
    if (sent.has(key) || sent.size >= MAX_PER_VISIT) return;
    sent.add(key);
    void fetch("/api/error", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(report), keepalive: true, credentials: "omit", referrerPolicy: "no-referrer" }).catch(() => undefined);
  } catch {
    // Reporting must not cause errors of its own.
  }
}

/** Failures of the network or cancelled work, which are not crashes. */
const isExpected = (e: unknown) => e instanceof Error && (e.name === "AbortError" || e.name === "TimeoutError" || /^(Failed to fetch|Load failed|NetworkError)/.test(e.message));

export function watchCrashes() {
  window.addEventListener("error", (e) => e.error && reportCrash(e.error));
  window.addEventListener("unhandledrejection", (e) => !isExpected(e.reason) && reportCrash(e.reason));
}
