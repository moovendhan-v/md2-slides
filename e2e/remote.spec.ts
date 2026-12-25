import type { Browser, BrowserContext, Page, WebSocketRoute } from "@playwright/test";
import { RELAY_HOST } from "../playwright.config";
import { expect, expectNothingCutOff, openDeck, settled, test } from "./support";

/** Sends the page's remote connection to the real relay, as the site's Worker does. Returns what cuts it. */
async function withRelay(target: Page | BrowserContext) {
  const open = new Set<WebSocketRoute>();
  const seen: (string | Buffer)[] = [];
  await target.routeWebSocket(/\/api\/remote\//, (page) => {
    const url = new URL(page.url());
    const relay = new WebSocket(`ws://${RELAY_HOST}${url.pathname}${url.search}`, { headers: { origin: `http://${RELAY_HOST}` } } as unknown as string[]);
    relay.binaryType = "arraybuffer";
    const early: (string | Buffer)[] = [];
    open.add(page);
    page.onMessage((m) => {
      seen.push(m);
      if (relay.readyState === WebSocket.OPEN) relay.send(m);
      else early.push(m);
    });
    page.onClose(() => {
      open.delete(page);
      relay.close();
    });
    relay.onopen = () => early.forEach((m) => relay.send(m));
    relay.onmessage = (e) => page.send(typeof e.data === "string" ? e.data : Buffer.from(e.data as ArrayBuffer));
    relay.onclose = (e) => {
      if (open.delete(page)) void page.close({ code: e.code >= 4000 ? e.code : 1012 });
    };
  });
  return {
    seen,
    drop: () =>
      [...open].forEach((ws) => {
        open.delete(ws);
        void ws.close({ code: 1012 });
      }),
  };
}

async function openPhone(browser: Browser, url: string, size = { width: 390, height: 780 }) {
  const context = await browser.newContext({ viewport: size, hasTouch: true, isMobile: true, colorScheme: "dark", reducedMotion: "reduce" });
  const relay = await withRelay(context);
  await context.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
  const phone = await context.newPage();
  await phone.goto(url);
  return { phone, relay, context };
}

/** Present, and read the link in the code. */
async function presentWithPhone(page: Page) {
  await page.getByRole("button", { name: "Present", exact: true }).click();
  await page.getByTitle("Use your phone as a remote").click();
  await expect(page.getByText("Waiting for your phone…")).toBeVisible();
  await expect(page.getByAltText("QR code that connects your phone")).toBeVisible();
  const secret = await page.evaluate(() => sessionStorage.getItem("md2slides-phone"));
  return `/remote#${secret}`;
}

const shown = (page: Page) => page.locator(".fixed [data-slide-frame]").first();

test("a phone controls the presentation", async ({ page, github, browser }) => {
  void github;
  const relay = await withRelay(page);
  await openDeck(page);
  const link = await presentWithPhone(page);
  const { phone, relay: phoneRelay, context } = await openPhone(browser, link);

  await expect(page.getByText("Your phone is connected")).toBeVisible();
  await expect(phone.locator("[data-slide-frame]").first()).toContainText("Every kind of slide");
  await expect(phone.getByRole("button", { name: "Back" })).toBeDisabled();
  await expectNothingCutOff(phone);

  // Only the slide on the big screen: no notes, no buttons.
  await page.getByRole("button", { name: "Show only the slide" }).click();
  await expect(page.getByText("Speaker notes")).toHaveCount(0);

  await phone.getByRole("button", { name: "Next" }).tap();
  await expect(shown(page)).toContainText("Cards and numbers");
  await expect(phone.locator("[data-slide-frame]").first()).toContainText("Cards and numbers");
  await phone.getByRole("button", { name: "Back" }).tap();
  await expect(shown(page)).toContainText("Every kind of slide");

  // The computer's own keys show on the phone.
  await page.keyboard.press("ArrowRight");
  await expect(phone.locator("[data-slide-frame]").first()).toContainText("Cards and numbers");

  await phone.getByRole("button", { name: "Slides" }).tap();
  await expectNothingCutOff(phone);
  await phone.getByRole("dialog").getByRole("button", { name: /Own colours/ }).tap();
  await expect(shown(page)).toContainText("Own colours");

  await phone.getByRole("button", { name: "Black" }).tap();
  await expect(phone.getByText("The screen is black")).toBeVisible();
  await phone.getByRole("button", { name: "Black" }).tap();
  await expect(phone.getByText("The screen is black")).toHaveCount(0);

  // A finger on the slide is a red dot at the same place on the big screen, and gone with it.
  await phone.getByRole("button", { name: "Laser" }).tap();
  const box = (await phone.getByRole("img", { name: /Move your finger/ }).boundingBox())!;
  await phone.mouse.move(box.x + box.width / 4, box.y + box.height / 2);
  await phone.mouse.down();
  await expect(page.locator("[data-phone-pointer]")).toHaveAttribute("style", /left: 25(\.\d+)?%; top: 50(\.\d+)?%/);
  await phone.mouse.up();
  await expect(page.locator("[data-phone-pointer]")).toHaveCount(0);

  // The relay sees nothing of the deck.
  const passed = [...relay.seen, ...phoneRelay.seen].filter((m) => m !== "ping");
  expect(passed.length).toBeGreaterThan(5);
  for (const m of passed) {
    expect(typeof m).not.toBe("string");
    expect(m.toString("latin1")).not.toMatch(/Every kind|Own colours|"do"|goto/);
  }
  await context.close();
  await page.mouse.move(300, 20);
  await expect(page.getByTitle("Use your phone as a remote")).toHaveText("Phone");
});

test("the remote comes back by itself, and ends when disconnected", async ({ page, github, browser }) => {
  void github;
  const relay = await withRelay(page);
  await openDeck(page);
  const { phone, relay: phoneRelay, context } = await openPhone(browser, await presentWithPhone(page), { width: 780, height: 360 });
  await expect(phone.getByRole("button", { name: "Next" })).toBeEnabled();
  await expectNothingCutOff(phone);
  await page.getByRole("button", { name: "Keep this view" }).click();

  // Both lose the network.
  phoneRelay.drop();
  relay.drop();
  await phone.getByRole("button", { name: "Next" }).tap();
  await expect(shown(page)).toContainText("Cards and numbers");

  // Closed and presented again: nothing to scan.
  await page.keyboard.press("Escape");
  await expect(phone.getByText("Waiting for the presentation")).toBeVisible();
  await page.getByRole("button", { name: "Present", exact: true }).click();
  await expect(phone.getByRole("button", { name: "Next" })).toBeEnabled();

  await page.getByTitle("Use your phone as a remote").click();
  await page.getByRole("button", { name: "Disconnect" }).click();
  await expect(phone.getByText("Waiting for the presentation")).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("md2slides-phone"))).toBeNull();
  await context.close();
});

test("a phone without a code is told what to do", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await page.goto("/remote");
  await expect(page.getByText("Scan the code first")).toBeVisible();
  await settled(page);
  await expectNothingCutOff(page);
});
