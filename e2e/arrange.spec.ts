import type { Locator, Page } from "@playwright/test";
import { expect, openDeck, test, type FakeGitHub } from "./support";

const DECK = `# Plan

### First

:::cards
- star | One | Text
- star | Two | Text
:::

> [!TIP] Remember

---
# Next

- Point
`;

const md = (page: Page) => page.getByLabel("Deck Markdown");
const slide = (page: Page) => page.locator("[data-current-slide]").last();
const block = (page: Page, text: string) => slide(page).locator("[data-block]", { hasText: text });

async function open(page: Page, github: FakeGitHub) {
  github.files["decks/new.md"] = DECK;
  await openDeck(page, "decks/new.md");
}

/** Where it is. A slide that has just changed is drawn anew: it has no place for a moment, and then moves until it fits. */
async function place(el: Locator) {
  let box: Awaited<ReturnType<Locator["boundingBox"]>> = null;
  await expect.poll(async () => {
    const was = box;
    box = await el.boundingBox();
    return box !== null && JSON.stringify(box) === JSON.stringify(was);
  }).toBe(true);
  return box!;
}

/** Press on `from`, and let go at a place in `to`, given as shares of its width and height. */
async function drag(page: Page, from: Locator, to: Locator, [x, y]: [number, number], release = true) {
  const a = await place(from);
  const b = await place(to);
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 10, a.y + a.height / 2 + 10);
  await page.mouse.move(b.x + b.width * x, b.y + b.height * y, { steps: 5 });
  if (release) await page.mouse.up();
}

test("a block is dragged to another place, into a column of its own, and to another slide", async ({ page, github }) => {
  await open(page, github);
  await drag(page, block(page, "Remember"), block(page, "First"), [0.5, 0.1], false);
  await expect(page.locator("[data-drop-mark=line]")).toBeVisible();
  await page.mouse.up();
  await expect(md(page)).toHaveValue(DECK.replace("### First\n\n", "> [!TIP] Remember\n\n### First\n\n").replace(":::\n\n> [!TIP] Remember\n", ":::\n"));
  // Nothing was opened for typing, and one step takes it back.
  await expect(page.locator("[data-typing]")).toHaveCount(0);
  await page.keyboard.press("ControlOrMeta+z");
  await expect(md(page)).toHaveValue(DECK);
  // At the side there is room for a column.
  await drag(page, block(page, "Remember"), block(page, "Two"), [0.98, 0.5]);
  await expect(md(page)).toHaveValue(/:::\n\n\|\|\|\n\n> \[!TIP\] Remember/);
  await expect(slide(page).locator("[data-column]")).toHaveCount(2);
  // Escape leaves it where it is.
  const now = await md(page).inputValue();
  await drag(page, block(page, "Remember"), block(page, "First"), [0.5, 0.1], false);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(md(page)).toHaveValue(now);
  // Onto one of the small pages.
  await drag(page, block(page, "Remember"), page.locator("[data-page-drop='1']"), [0.5, 0.5]);
  await expect(md(page)).toHaveValue(/- Point\n\n> \[!TIP\] Remember/);
  await expect(md(page)).not.toHaveValue(/\|\|\|/);
});

test("the grip moves a block with the arrow keys", async ({ page, github }) => {
  await open(page, github);
  await block(page, "Two").getByText("Two").click();
  await page.keyboard.press("Escape");
  await block(page, "Two").getByText("Two").click();
  const grip = page.getByRole("button", { name: "Move this block" });
  await grip.press("ArrowUp");
  await expect(md(page)).toHaveValue(/# Plan\n\n:::cards[^]*:::\n\n### First/);
  await grip.press("ArrowRight");
  await expect(slide(page).locator("[data-column]")).toHaveCount(2);
});

test("elements are dragged onto the slide or clicked", async ({ page, github }) => {
  await open(page, github);
  await page.getByRole("button", { name: "Elements", exact: true }).click();
  const panel = page.getByRole("complementary", { name: "Elements" });
  await panel.getByLabel("Search elements").fill("quote");
  await drag(page, panel.getByRole("button", { name: "Quote", exact: true }), block(page, "First"), [0.5, 0.05]);
  await expect(md(page)).toHaveValue(/# Plan\n\n> [^]*\n### First/);
  await panel.getByLabel("Search elements").fill("checklist");
  await panel.getByRole("button", { name: "Checklist", exact: true }).click();
  // Below the one that is chosen, which is the quote.
  await expect(md(page)).toHaveValue(/# Plan\n\n> [^]*- \[x\][^]*\n### First/);
});

test("space is pulled on the slide and written as numbers", async ({ page, github }) => {
  await open(page, github);
  await block(page, "First").hover();
  const pull = async (name: string, dx: number, dy: number) => {
    const b = (await page.getByRole("button", { name }).first().boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2 + dx / 2, b.y + b.height / 2 + dy / 2);
    await page.mouse.move(b.x + b.width / 2 + dx, b.y + b.height / 2 + dy);
    await page.mouse.up();
  };
  const before = await place(block(page, "First"));
  await pull("Space at the left", 40, 0);
  await expect(md(page)).toHaveValue(/^<!-- pad: 5\.6 6\.4 5\.6 [\d.]+ -->\n# Plan/);
  const after = await place(block(page, "First"));
  expect(Math.abs(after.x - before.x - 40)).toBeLessThan(3);
  await pull("Space between blocks", 0, 12);
  await expect(md(page)).toHaveValue(/pad: [\d. ]+; gap: [\d.]+ -->/);
  // The whole pull is one step.
  await page.keyboard.press("ControlOrMeta+z");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(md(page)).toHaveValue(DECK);
  await expect(block(page, "Remember")).toBeVisible();
  await drag(page, block(page, "Remember"), block(page, "Two"), [0.98, 0.5]);
  await block(page, "First").hover();
  await pull("Width of the columns", -90, 0);
  await expect(md(page)).toHaveValue(/<!-- cols: (\d+) (\d+) -->/);
});
