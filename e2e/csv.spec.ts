import type { Page } from "@playwright/test";
import { decodeShare } from "../src/domain/share/codec";
import { expect, openDeck, test } from "./support";

const SALES = `Month;Region;Revenue;Costs;Note
Jan;EU;1.200,50 €;800;private
Feb;EU;1.450,00 €;900;private
Mar;US;1.700,00 €;950;private
Apr;US;2.100,00 €;990;private
May;US;2.600,00 €;1010;private
`;
const DECK = "# Revenue\n\n:::csv style=column file=../data/sales.csv\n:::\n\n---\n# Last\nEnd\n";
const frame = (page: Page) => page.locator("[data-slide-drop] [data-slide-frame]").first();

/** Drop a text file on the slide. */
const drop = (page: Page, name: string, text: string) =>
  frame(page).evaluate(
    (el, { name, text }) => {
      const data = new DataTransfer();
      data.items.add(new File([text], name, { type: "text/csv" }));
      const r = el.getBoundingClientRect();
      el.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, clientX: r.x + 20, clientY: r.y + 20, dataTransfer: data }));
    },
    { name, text },
  );

test("a chart shows the file of the repository, and its new numbers after a sync", async ({ page, github }) => {
  Object.assign(github.files, { "decks/plan.md": DECK, "data/sales.csv": SALES });
  await openDeck(page, "decks/plan.md");
  await expect(frame(page)).toContainText("May");
  await expect(frame(page)).toContainText("Revenue");
  await expect(frame(page)).not.toContainText("private");
  github.files["data/sales.csv"] = `${SALES}Jun;US;3.000,00 €;1100;private\n`;
  await page.getByRole("button", { name: /^Sync/ }).first().click();
  await expect(frame(page)).toContainText("Jun");
});

test("columns, rows and the file are chosen beside the chart", async ({ page, github }) => {
  Object.assign(github.files, { "decks/plan.md": DECK, "data/sales.csv": SALES, "data/team size.csv": "Team,People\nCore,4\nWeb,6\n" });
  await openDeck(page, "decks/plan.md");
  const source = page.getByLabel("Deck Markdown");
  await frame(page).getByText("May").click();
  await page.getByRole("button", { name: "Data", exact: true }).click();
  await page.getByRole("checkbox", { name: "Costs" }).uncheck();
  await expect(source).toHaveValue(/file=\.\.\/data\/sales\.csv\nMonth,Revenue\n:::/);
  await page.getByLabel("Rows").selectOption("First 5");
  await expect(source).toHaveValue(/sales\.csv first=5\nMonth,Revenue\n:::/);
  await page.getByRole("button", { name: /sales\.csv/ }).click();
  await page.getByRole("button", { name: /team size\.csv/ }).click();
  await expect(source).toHaveValue(/file=\.\.\/data\/team%20size\.csv first=5\n:::/);
  await expect(frame(page)).toContainText("Core");
});

test("a dropped .csv becomes a chart, is committed with the deck, and can be undone", async ({ page, github }) => {
  await openDeck(page, "decks/plan.md");
  const source = page.getByLabel("Deck Markdown");
  const before = await source.inputValue();
  await drop(page, "Q3 Sales.csv", SALES);
  await expect(source).toHaveValue(/:::csv style=line file=\.\.\/data\/q3-sales\.csv\n:::/);
  await expect(frame(page)).toContainText("Revenue");
  await page.locator("[data-sonner-toast]").getByRole("button", { name: "Undo" }).click();
  await expect(source).toHaveValue(before);
  await drop(page, "Q3 Sales.csv", SALES);
  await page.getByRole("button", { name: "Commit 2 changes" }).click();
  await page.getByRole("button", { name: "Push to GitHub" }).click();
  await expect.poll(() => github.files["data/q3-sales.csv"]).toBe(SALES);
});

test("a file that isn't there is said so, until it is", async ({ page, github }) => {
  github.files["decks/plan.md"] = DECK;
  await openDeck(page, "decks/plan.md");
  await expect(frame(page)).toContainText("Can’t find sales.csv");
  github.files["data/sales.csv"] = SALES;
  await page.getByRole("button", { name: /^Sync/ }).first().click();
  await expect(frame(page)).toContainText("May");
});

test("a share link takes the shown numbers along, and nothing else of the file", async ({ page, github, context }) => {
  Object.assign(github.files, { "decks/plan.md": DECK, "data/sales.csv": SALES });
  await openDeck(page, "decks/plan.md");
  await page.getByRole("button", { name: "Share", exact: true }).click();
  const field = page.getByLabel("Share link");
  await expect(field).toHaveValue(/\/v#/);
  const url = await field.inputValue();
  const shared = await decodeShare(url.split("#")[1]);
  expect(shared.files).toEqual({ "data/sales.csv": expect.stringMatching(/^Month,Revenue,Costs\nJan/) });
  const viewer = await context.newPage();
  await viewer.goto(url);
  await expect(viewer.locator("[data-slide-frame]").first()).toContainText("May");
});
