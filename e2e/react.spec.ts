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
});
