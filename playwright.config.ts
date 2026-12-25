import { defineConfig } from "@playwright/test";

/**
 * Screen tests: the built app and the React package in a real browser, compared with the pictures
 * in e2e/screens. See docs/screen-tests.md.
 */
const APP = 3100;
const REACT = 3101;
const RELAY = 3102;

export default defineConfig({
  testDir: "e2e",
  snapshotPathTemplate: "e2e/screens/{testFileName}/{arg}{ext}",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 4,
  timeout: 30_000,
  reporter: process.env.CI ? [["github"], ["list"], ["html", { open: "never" }]] : [["list"], ["html", { open: "never" }]],
  expect: {
    timeout: 8_000,
    toHaveScreenshot: {
      animations: "disabled",
      // Machines smooth the edges of letters slightly differently. Moved, missing or recoloured parts are far above this.
      threshold: 0.2,
      maxDiffPixels: 400,
    },
  },
  use: {
    baseURL: `http://localhost:${APP}`,
    viewport: { width: 1440, height: 900 },
    colorScheme: "dark",
    locale: "en-GB",
    timezoneId: "UTC",
    contextOptions: { reducedMotion: "reduce" },
    trace: "on-first-retry",
  },
  webServer: [
    { command: `npx next start -p ${APP}`, url: `http://localhost:${APP}/app`, reuseExistingServer: !process.env.CI, timeout: 60_000 },
    { command: `node e2e/react-host/serve.mjs ${REACT}`, url: `http://localhost:${REACT}`, reuseExistingServer: !process.env.CI, timeout: 60_000 },
    // The phone remote's relay, in Cloudflare's own runtime. `next start` doesn't have it; e2e/remote.spec.ts joins the two.
    { command: `npx wrangler dev -c worker/relay-only.jsonc --port ${RELAY}`, url: `http://localhost:${RELAY}`, reuseExistingServer: !process.env.CI, timeout: 60_000, env: { WRANGLER_SEND_METRICS: "false" } },
  ],
});

export const REACT_URL = `http://localhost:${REACT}`;
export const RELAY_HOST = `localhost:${RELAY}`;
