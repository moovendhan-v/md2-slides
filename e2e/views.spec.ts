import type { Page } from "@playwright/test";
import { expect, expectNothingCutOff, openDeck, test, type FakeGitHub } from "./support";

const DECK = `# One
^ Start

First text

:::cards
- star | A | a
- star | B | b
:::

Note: Say hello

---
# Two
- x
`;
const source = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem("md2slides-prefs") ?? "{}") as { state?: { view?: string } }).state?.view);
const view = async (page: Page, name: string) => {
  await page.getByRole("button", { name: "Views" }).click();
  await page.getByRole("radio", { name, exact: true }).click();
};
async function open(page: Page, github: FakeGitHub) {
  github.files["decks/new.md"] = DECK;
  await openDeck(page, "decks/new.md");
}
/** The whole Markdown, from the Split view. */
const md = async (page: Page) => {
  await view(page, "Split");
  return page.getByLabel("Deck Markdown").inputValue();
};

test("every view can be chosen, fits the window, and is there after a refresh", async ({ page, github }) => {
  await open(page, github);
  for (const width of [1440, 1024]) {
    await page.setViewportSize({ width, height: 844 });
    for (const name of ["Document", "Split", "Canvas", "Filmstrip", "All slides", "Components", "Markdown"]) {
      await view(page, name);
      await expectNothingCutOff(page);
    }
  }
  await view(page, "Canvas");
  expect(await source(page)).toBe("canvas");
  await page.reload();
  await page.locator("main").getByText("decks/new.md").first().click();
  await expect(page.getByRole("tab", { name: "Speaker notes" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Slides" }).locator("[data-slide-frame]")).toHaveCount(2);
});

test("the document: write a slide from top to bottom", async ({ page, github }) => {
  await open(page, github);
  await view(page, "Document");
  await expect(page.getByLabel("Title")).toHaveValue("One");
  await page.getByLabel("Title").fill("One more");
  await page.getByLabel("Kicker").fill("");
  await page.getByLabel("Text", { exact: true }).click();
  await page.keyboard.press("ControlOrMeta+End");
  // A blank line makes two texts of it, once it is left.
  await page.keyboard.type("\n\nSecond text");
  await expect(page.getByLabel("Text", { exact: true })).toHaveCount(1);
  await page.getByLabel("cards (Markdown)").click();
  await expect(page.getByLabel("cards (Markdown)")).toBeFocused();
  await page.keyboard.press("ControlOrMeta+Home");
  await page.keyboard.press("End");
  await page.keyboard.type(" cols=1");
  await page.getByLabel("New text").click();
  await page.keyboard.type("Last words");
  await expect(page.getByLabel("Text", { exact: true })).toHaveCount(3);
  await page.getByLabel("Speaker notes").fill("Say goodbye");
  // The slide below it is edited in place, too.
  await page.getByLabel("Live preview").getByText("Second text").click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("Changed below");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Move cards up" }).click({ force: true });
  await page.getByLabel("Outline and files").getByRole("button", { name: /Two/ }).click();
  await expect(page.getByLabel("Title")).toHaveValue("Two");
  expect((await md(page)).replace(/\n{3,}/g, "\n\n")).toBe(`# One more

First text

:::cards cols=1
- star | A | a
- star | B | b
:::

Changed below

Last words

Note: Say goodbye

---
# Two
- x
`);
});

test("the canvas: pages on the left, the slide's Markdown and notes below", async ({ page, github }) => {
  await open(page, github);
  await view(page, "Canvas");
  const pages = page.getByRole("navigation", { name: "Slides" });
  await pages.getByRole("button", { name: "Slide 2: Two" }).click();
  const box = page.getByLabel("Markdown of this slide");
  await expect(box).toHaveValue("# Two\n- x");
  await box.fill("# Two\n- x\n- y");
  await expect(page.locator("[data-current-slide]")).toContainText("y");
  await page.getByRole("tab", { name: "Speaker notes" }).click();
  await page.getByRole("tabpanel").or(page.getByLabel("Speaker notes").last()).fill("Mine");
  // A new block goes to the end of the slide and is chosen.
  await page.getByRole("toolbar", { name: "Slides" }).getByRole("button", { name: "Insert" }).click();
  await page.getByLabel("Search blocks").fill("Testimonials");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("toolbar", { name: "Edit on the slide" })).toBeVisible();
  await expect(page.locator("[data-current-slide]")).toContainText("Priya N.");
  await pages.getByRole("button", { name: "Slide 2: Two" }).press("Alt+ArrowUp");
  await expect(pages.getByRole("button", { name: "Slide 1: Two" })).toBeVisible();
  expect(await md(page)).toMatch(/^# Two\n- x\n- y\n\n:::cards style=quote\n[^]*:::\n\nNote: Mine\n\n---\n+# One/);
});
