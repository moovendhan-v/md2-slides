import { REACT_URL } from "../playwright.config";
import { expect, expectNothingCutOff, settled, test } from "./support";

test("React package, dark, Markdown beside the slides", async ({ page }) => {
  await page.goto(REACT_URL);
  await expect(page.locator("[data-slide-frame]").first()).toContainText("Slides in your app");
  await settled(page);
  await expectNothingCutOff(page);
  await expect(page).toHaveScreenshot("markdown-dark.png");
  await page.getByLabel("Deck Markdown").fill("# Edited in the host");
  await expect(page.locator("[data-slide-frame]").first()).toContainText("Edited in the host");
});

test("React package, light, editing on the slides", async ({ page }) => {
  await page.goto(`${REACT_URL}/?theme=light&mode=slides`);
  await expect(page.locator("[data-slide-frame]").first()).toContainText("Slides in your app");
  await settled(page);
  await expect(page).toHaveScreenshot("slides-light.png");
  // Blocks are restyled here, but their text is edited in the Markdown.
  await page.locator("[data-slide-frame]").first().getByText("Loads with the page").click({ force: true });
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.locator("textarea")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Edit in Markdown" }).click();
  await expect(page.getByLabel("Deck Markdown")).toBeFocused();
  const line = await page.getByLabel("Deck Markdown").evaluate((el: HTMLTextAreaElement) => el.value.slice(0, el.selectionStart).split("\n").length);
  expect(line).toBe(8);
});
