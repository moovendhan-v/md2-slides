import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { decodeShare } from "../src/domain/share/codec";
import { expect, openDeck, test } from "./support";

const DECK = "# Growth\nHow we did\n\nNote: say nothing about the secret\n\n---\n# Second\nEnd\n";

const shared = async (page: Page) => {
  const field = page.getByLabel("Share link");
  await expect(field).toHaveValue(/\/v#/);
  return decodeShare((await field.inputValue()).split("#")[1]);
};

test("speaker notes that are switched off are not in the link", async ({ page, github, context }) => {
  github.files["decks/plan.md"] = DECK;
  await openDeck(page, "decks/plan.md");
  await page.getByRole("button", { name: "Share", exact: true }).click();
  const notes = page.getByRole("switch", { name: /speaker notes/i });
  // Off to begin with.
  expect((await shared(page)).md).not.toContain("secret");
  await notes.setChecked(true);
  await expect.poll(async () => (await shared(page)).md).toContain("secret");
  await notes.setChecked(false);
  // At once: the link with the notes must not be there to copy.
  expect((await shared(page)).md).not.toContain("secret");
  const viewer = await context.newPage();
  await viewer.goto(await page.getByLabel("Share link").inputValue());
  await expect(viewer.locator("[data-slide-frame]").first()).toContainText("How we did");
  await expect(viewer.locator("[data-slide-frame]")).toHaveCount(2);
});

test("nor in an HTML presentation without them", async ({ page, github }) => {
  github.files["decks/plan.md"] = DECK;
  await openDeck(page, "decks/plan.md");
  await page.getByRole("button", { name: "Export", exact: true }).click();
  await page.getByRole("switch", { name: /speaker notes/i }).setChecked(false);
  const file = page.waitForEvent("download");
  await page.getByRole("dialog").getByRole("button", { name: /^(Export|Download)/ }).last().click();
  const html = readFileSync(await (await file).path(), "utf8");
  const deck = await decodeShare(html.match(/__MD2SLIDES_DECK__="([^"]+)"/)![1]);
  expect(deck.md).toContain("How we did");
  expect(deck.md).not.toContain("secret");
});
