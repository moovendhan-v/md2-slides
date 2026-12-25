import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test as base, type Page } from "@playwright/test";

const TOUR = readFileSync(join(__dirname, "tour.md"), "utf8");
const svg = (body: string, w: number, h: number) => `data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`).toString("base64")}`;

export const IMAGES: Record<string, string> = {
  "assets/logo.svg": svg('<circle cx="20" cy="20" r="16" fill="#e11d48"/><rect x="44" y="12" width="96" height="16" rx="4" fill="#e11d48"/>', 150, 40),
  "assets/photo.svg": svg('<rect width="600" height="600" fill="#0ea5e9"/><circle cx="430" cy="160" r="70" fill="#fde047"/><path d="M0 600 220 300 380 480 480 380 600 600Z" fill="#14532d"/>', 600, 600),
};

export interface Commit {
  repo: string;
  branch: string;
  message: string;
  changes: { path: string; content: string }[];
}

/** A pretend GitHub with one repository. Commits really change it. */
export class FakeGitHub {
  files: Record<string, string> = { "decks/tour.md": TOUR, "decks/plan.md": "# Plan\nWhat we do next.\n\n---\n# Second\n- One\n", ...IMAGES };
  commits: Commit[] = [];

  async install(page: Page) {
    await page.route("**/api/**", (route) => {
      const url = new URL(route.request().url());
      const json = (body: unknown) => route.fulfill({ json: body });
      switch (url.pathname) {
        case "/api/auth/me":
          return json({ user: { login: "demo", name: "Demo", avatar: "", scope: "repo", since: 0 }, manageUrl: "#" });
        case "/api/github/repos":
          return json([{ id: "acme/decks", branch: "main", private: false, canPush: true, pushedAt: new Date().toISOString() }]);
        case "/api/github/branches":
          return json(["main"]);
        case "/api/github/tree":
          return json({ paths: Object.keys(this.files), truncated: false });
        case "/api/github/file": {
          const content = this.files[url.searchParams.get("path") ?? ""];
          if (content == null) return route.fulfill({ status: 404, body: "Not Found" });
          return content.startsWith("data:") ? json({ dataUrl: content }) : route.fulfill({ body: content });
        }
        case "/api/github/commit": {
          const commit = route.request().postDataJSON() as Commit;
          this.commits.push(commit);
          for (const c of commit.changes) this.files[c.path] = c.content;
          return json({ sha: "abc", url: "#" });
        }
        default:
          return route.fulfill({ status: 404, body: "" });
      }
    });
    await page.addInitScript(() => {
      // Sandboxed layout frames have no storage.
      if (location.protocol.startsWith("http") && !localStorage.getItem("md2slides-prefs")) localStorage.setItem("md2slides-prefs", JSON.stringify({ state: { selectedRepos: { demo: ["acme/decks"] } }, version: 1 }));
    });
  }
}

const FONT = {
  sans: readFileSync(require.resolve("@fontsource-variable/geist/files/geist-latin-wght-normal.woff2")),
  mono: readFileSync(require.resolve("@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2")),
};

/** The same fonts on every machine, and nothing from the internet. */
async function offline(page: Page) {
  await page.route(/^https?:\/\/(?!localhost)/, (route) => {
    const url = new URL(route.request().url());
    const cors = { "access-control-allow-origin": "*" };
    if (url.hostname === "fonts.googleapis.com") {
      const faces = url.searchParams.getAll("family").map((f) => {
        const name = f.split(":")[0];
        return `@font-face{font-family:"${name}";font-weight:100 900;src:url(https://fonts.gstatic.com/${/mono/i.test(name) ? "mono" : "sans"}.woff2) format("woff2")}`;
      });
      return route.fulfill({ headers: cors, contentType: "text/css", body: faces.join("\n") });
    }
    if (url.hostname === "fonts.gstatic.com") return route.fulfill({ headers: cors, contentType: "font/woff2", body: url.pathname.includes("mono") ? FONT.mono : FONT.sans });
    return route.abort();
  });
}

export const test = base.extend<{ github: FakeGitHub; errors: string[] }>({
  /** Uncaught errors of the page. Every test fails if there are any. */
  errors: [
    async ({ page }, run) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await run(errors);
      expect(errors, "errors in the page").toEqual([]);
    },
    { auto: true },
  ],
  page: async ({ page }, run) => {
    await offline(page);
    await run(page);
  },
  github: async ({ page }, run) => {
    const github = new FakeGitHub();
    await github.install(page);
    await run(github);
  },
});
export { expect };

/** Open the app, and a deck in the editor. */
export async function openDeck(page: Page, path = "decks/tour.md") {
  await page.goto("/app");
  await page.locator("main").getByText(path).first().click();
  await expect(page.getByLabel("Deck Markdown")).toBeVisible();
  // Phones show one pane at a time, so there may be no slide yet.
  if ((page.viewportSize()?.width ?? 1280) >= 1000) await expect(page.locator("[data-slide-frame]").first()).toBeVisible();
  await settled(page);
}

/** Fonts and images have loaded, and what comes in with an animation is there. Endless ones, such as a spinner, are not waited for. */
export async function settled(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((i) => i.decode().catch(() => undefined)));
  });
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getComputedTiming().endTime === Infinity));
}

/** No visible control is cut off at the side of the window, and the page doesn't scroll sideways. */
export async function expectNothingCutOff(page: Page) {
  const cut = await page.evaluate(() => {
    const out: string[] = [];
    if (document.documentElement.scrollWidth > innerWidth) out.push(`page is ${document.documentElement.scrollWidth}px wide in a ${innerWidth}px window`);
    for (const el of document.querySelectorAll<HTMLElement>("button, a[href], input, [role=tab]")) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height || !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      // Inside something meant to scroll sideways (the slide strip), or a slide drawn small.
      if (el.closest("[data-slide-frame], [inert], .sr-only") || el.classList.contains("sr-only")) continue;
      let scrolls = false;
      for (let p = el.parentElement; p; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowX) && p.scrollWidth > p.clientWidth) scrolls = true;
      if (!scrolls && (r.right > innerWidth + 1 || r.left < -1)) out.push(el.getAttribute("aria-label") || el.textContent?.trim().slice(0, 40) || el.outerHTML.slice(0, 80));
    }
    return out;
  });
  expect(cut, "controls cut off at the edge of the window").toEqual([]);
}
