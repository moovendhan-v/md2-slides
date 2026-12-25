import { join } from "node:path";
import { expect, expectNothingCutOff, openDeck, settled, test } from "./support";

const OFFICE = join(__dirname, "../src/domain/import/__tests__/office.pptx");

test("a PowerPoint becomes a deck, committed with its pictures", async ({ page, github }) => {
  await page.goto("/app");
  await page.getByRole("button", { name: "Import PowerPoint" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("PowerPoint file").setInputFiles(OFFICE);
  await expect(dialog.locator("figure")).toHaveCount(12);
  await expect(dialog.locator("figure").nth(1)).toContainText("Germany and France first");
  // The bars of a chart with several series are there, the largest as high as the chart.
  const bars = await dialog.locator("figure").nth(7).locator('[data-slide-frame] div').evaluateAll((els) => els.filter((e) => /^height /.test(getComputedStyle(e).transition)).map((e) => (e as HTMLElement).offsetHeight));
  expect(bars).toHaveLength(6);
  expect(Math.min(...bars)).toBeGreaterThan(5);
  await dialog.getByRole("button", { name: "Show all 13 slides" }).click();
  await expect(dialog.locator("figure")).toHaveCount(13);
  await dialog.getByText("Include 1 hidden slide").click();
  await expect(dialog.getByText("14 slides")).toBeVisible();
  await dialog.getByText("Include 1 hidden slide").click();
  await dialog.getByLabel("Name").fill("Q3 Review");
  await dialog.getByRole("button", { name: "Create deck" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Imported 13 slides to decks/q3-review.md")).toBeVisible();
  await expect(page.getByLabel("Deck Markdown")).toHaveValue(/!\[\]\(\.\.\/assets\/q3-review\/image1\.png\)/);
  await expect(page.locator("[data-current-slide]")).toContainText("Q3 business review");

  // The deck and its pictures are committed together.
  await page.getByRole("button", { name: /^Commit/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^(Commit|Push)/ }).last().click();
  await expect.poll(() => github.commits.length).toBe(1);
  expect(github.commits[0].changes.map((c) => c.path).sort()).toEqual(["assets/q3-review/image1.png", "assets/q3-review/image2.jpg", "decks/q3-review.md"]);
});

test("undo takes an imported deck and its pictures away", async ({ page, github }) => {
  void github;
  await openDeck(page);
  // Dropped on the open deck, it is imported and not added as an image.
  const data = await page.evaluateHandle(async (b64) => {
    const d = new DataTransfer();
    d.items.add(new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], "Office.pptx"));
    return d;
  }, (await import("node:fs")).readFileSync(OFFICE).toString("base64"));
  for (const type of ["dragover", "drop"]) await page.locator("[data-slide-drop]").first().dispatchEvent(type, { dataTransfer: data });
  await page.getByRole("dialog").getByRole("button", { name: "Create deck" }).click();
  await page.locator("[data-sonner-toast]").getByRole("button", { name: "Undo" }).click();
  await expect(page.locator("main").getByText("decks/tour.md").first()).toBeVisible();
  await expect(page.locator("main").getByText("office.md")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Commit", exact: true })).toHaveAttribute("title", "No changes to commit");
});

test("files that can't be imported say why, and phones can import too", async ({ page, github }) => {
  void github;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/app");
  await page.getByRole("button", { name: "Import PowerPoint" }).click();
  const dialog = page.getByRole("dialog");
  const file = dialog.getByLabel("PowerPoint file");
  await file.setInputFiles({ name: "old.ppt", mimeType: "", buffer: Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 1]) });
  await expect(dialog.getByRole("alert")).toContainText("password or is in the old .ppt format");
  await file.setInputFiles({ name: "broken.pptx", mimeType: "", buffer: Buffer.from("not a zip") });
  await expect(dialog.getByRole("alert")).toContainText("damaged or not a PowerPoint");
  await file.setInputFiles(OFFICE);
  await expect(dialog.getByRole("button", { name: "Create deck" })).toBeInViewport();
  await settled(page);
  await expectNothingCutOff(page);
});
