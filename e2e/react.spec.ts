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
  // A text is typed over right there; Style opens the other looks of its block.
  await page.locator("[data-slide-frame]").first().getByText("Loads with the page").click();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.type(", fast");
  await page.keyboard.press("Tab");
  await expect(page.locator("[data-slide-frame]").first()).toContainText("Loads with the page, fast");
  await page.getByRole("toolbar", { name: "Edit on the slide" }).getByRole("button", { name: /^Other looks/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.locator("textarea")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Edit in Markdown" }).click();
  await expect(page.getByLabel("Deck Markdown")).toBeFocused();
  const line = await page.getByLabel("Deck Markdown").evaluate((el: HTMLTextAreaElement) => el.value.slice(0, el.selectionStart).split("\n").length);
  expect(line).toBe(8);
});

test("React package, a diagram on its own", async ({ page }) => {
  const loaded: string[] = [];
  page.on("request", (r) => loaded.push(r.url()));
  await page.goto(`${REACT_URL}/?page=diagram&theme=light`);
  const diagram = page.getByRole("img", { name: /Next\.js/ });
  await expect(diagram).toContainText("Postgres");
  await expect(diagram.locator('img[src^="data:image/svg+xml"]').first()).toBeVisible();
  const box = (await diagram.boundingBox())!;
  expect(box.width).toBeLessThanOrEqual(640);
  // Icons without a logo come from the package's own font, also outside the studio.
  expect(await diagram.locator("i.ph").first().evaluate((el) => getComputedStyle(el).fontFamily + getComputedStyle(el, "::before").content)).toMatch(/Phosphor.*"."/);
  expect(loaded.filter((u) => u.endsWith(".wasm"))).toEqual([]);
});

test("React package, the diagram editor", async ({ page }) => {
  await page.goto(`${REACT_URL}/?page=editor`);
  const source = page.getByLabel("Diagram as text");
  const diagram = page.locator("[data-md2slides-diagram]").getByRole("img", { name: /^Architecture diagram/ });
  await expect(diagram).toContainText("Postgres");
  // Beside each other, and stacked where there is no room for that.
  const beside = async () => (await diagram.boundingBox())!.x > (await source.boundingBox())!.x + (await source.boundingBox())!.width;
  await expect.poll(beside).toBe(true);
  await page.setViewportSize({ width: 390, height: 800 });
  await expect.poll(beside).toBe(false);
  await expectNothingCutOff(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await source.press("ControlOrMeta+End");
  await source.pressSequentially("\nAPI -> Billing service");
  await expect(diagram).toContainText("Billing service");
  await expectNothingCutOff(page);
  // Suggestions, here too.
  await source.pressSequentially(" -> gha");
  await page.getByRole("option", { name: /GitHub Actions/ }).click();
  await expect(source).toHaveValue(/Billing service -> GitHub Actions$/);
  // The coloured copy lies exactly under the text, also with long lines and when scrolled.
  await source.fill(Array.from({ length: 80 }, (_, i) => `Service ${i} -> A rather long name for the other service ${i}: with a label that wraps`).join("\n"));
  await source.evaluate((el) => el.scrollTo(0, 700));
  await expect.poll(() => source.evaluate((el: HTMLTextAreaElement) => {
    const copy = el.previousElementSibling!.firstElementChild as HTMLElement;
    return { height: copy.offsetHeight - (el.scrollHeight - 32), moved: copy.style.transform };
  })).toEqual({ height: 0, moved: "translateY(-700px)" });
  // A mistake is said under the diagram, with its line.
  await source.fill("A -> B\n}");
  await expect(page.getByText(/line 2/i)).toBeVisible();
  // Read only: just the diagram.
  await page.goto(`${REACT_URL}/?page=editor&readonly`);
  await expect(diagram).toContainText("Postgres");
  await expect(source).toHaveCount(0);
});
