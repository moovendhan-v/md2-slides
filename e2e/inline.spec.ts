import type { Page } from "@playwright/test";
import { expect, openDeck, test, type FakeGitHub } from "./support";

const DECK = `# What customers say
^ Customers

:::cards style=quoteLines
- user | Priya N., VP Engineering | Our board deck now ships from a pull request.
- user | Leo M., Solutions Architect | Client updates take minutes.
- user | Sam O., Head of Growth | One link, always current.
:::

---
# Plan

| Item | Owner | Due |
|---|---|---|
| Design | Ana | May |
| Build | Bo | June |

---
# Steps
- [x] First
- [ ] Second
`;

const md = (page: Page) => page.getByLabel("Deck Markdown").inputValue();
const slide = (page: Page) => page.locator("[data-current-slide]");
const tools = (page: Page) => page.getByRole("toolbar", { name: "Edit on the slide" });

async function open(page: Page, github: FakeGitHub, text = DECK) {
  github.files["decks/new.md"] = text;
  await openDeck(page, "decks/new.md");
}
const next = (page: Page) => page.getByRole("button", { name: "Next slide" }).click();

test("a text on the slide is typed over where it stands", async ({ page, github }) => {
  await open(page, github);
  await slide(page).getByText("Client updates take minutes.").click();
  await expect(page.locator("[data-typing]")).toBeFocused();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.type(" Really **every** time.");
  // Letter by letter in the Markdown, nothing else changed.
  expect(await md(page)).toBe(DECK.replace("take minutes.", "take minutes. Really **every** time."));
  // Tab goes on to who said it, then their role.
  await page.keyboard.press("Tab");
  await page.keyboard.type("Lea M.");
  await page.keyboard.press("Tab");
  await page.keyboard.type("Architect");
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-typing]")).toHaveCount(0);
  expect(await md(page)).toContain("- user | Lea M., Architect | Client updates take minutes. Really **every** time.");
  await expect(slide(page).locator("[data-row='1']")).toContainText("Really every time.");
  // Escape puts back what was there.
  await slide(page).getByText("What customers say").click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("Oops");
  await expect(page.getByLabel("Deck Markdown")).toHaveValue(/# Oops/);
  await page.keyboard.press("Escape");
  await expect(page.getByLabel("Deck Markdown")).toHaveValue(/# What customers say/);
  // One step back is one text, not one letter.
  await page.locator("body").press("Escape");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(page.getByLabel("Deck Markdown")).toHaveValue(/Lea M\., Solutions Architect/);
});

test("a card is coloured, sized, moved, added and deleted", async ({ page, github }) => {
  await open(page, github);
  await slide(page).locator("[data-row='1'] svg").click();
  await expect(tools(page)).toBeVisible();
  await tools(page).getByRole("button", { name: "Colour of this card" }).click();
  await page.getByRole("button", { name: "Accent colour of the deck" }).click();
  await expect(page.getByLabel("Deck Markdown")).toHaveValue(/take minutes\. \{color=accent\}/);
  await tools(page).getByRole("button", { name: "Size of this card" }).click();
  await page.getByRole("menuitem", { name: "Tall" }).click();
  await expect(page.getByLabel("Deck Markdown")).toHaveValue(/take minutes\. \{color=accent h=2\}/);
  await tools(page).getByRole("button", { name: "Move card back" }).click();
  await expect(slide(page).locator("[data-row='0']")).toContainText("Leo M.");
  // Pull the corner back to one line, and out to two columns.
  const corner = page.getByRole("button", { name: "Size of the card" });
  await expect(corner).toBeVisible();
  const box = (await corner.boundingBox())!;
  const card = (await slide(page).locator("[data-row='0']").boundingBox())!;
  await page.mouse.move(box.x + 8, box.y + 8);
  await page.mouse.down();
  await page.mouse.move(box.x + 8 + card.width * 0.9, box.y + 8 - card.height * 0.5, { steps: 5 });
  await page.mouse.up();
  await expect(page.getByLabel("Deck Markdown")).toHaveValue(/take minutes\. \{color=accent w=2\}/);
  await tools(page).getByRole("button", { name: "Add a card after this one" }).click();
  await expect(page.locator("[data-typing]")).toBeFocused();
  await page.keyboard.type("New words");
  await page.keyboard.press("Enter");
  expect(await md(page)).toMatch(/w=2\}\n- user \| Name, Role \| New words\n- user \| Priya/);
  await page.keyboard.press("Delete");
  await expect(page.getByLabel("Deck Markdown")).not.toHaveValue(/New words/);
  await page.keyboard.press("ControlOrMeta+z");
  await expect(page.getByLabel("Deck Markdown")).toHaveValue(/New words/);
});

test("a table is filled in like a spreadsheet", async ({ page, github }) => {
  await open(page, github);
  await next(page);
  await slide(page).getByText("June").click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("July");
  // Past the last cell there is another row.
  await page.keyboard.press("Tab");
  await expect(slide(page).locator("[data-row='2'] [data-typing]")).toBeFocused();
  for (const t of ["Ship", "Cy", "August"]) {
    await page.keyboard.type(t);
    if (t !== "August") await page.keyboard.press("Tab");
  }
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Deck Markdown")).toHaveValue(/\| Build \| Bo \| July \|\n\| Ship \| Cy \| August \|/);
  await slide(page).getByText("Ana").click();
  await page.keyboard.press("Enter");
  await tools(page).getByRole("button", { name: "Column" }).click();
  await page.getByRole("menuitem", { name: "Add right" }).click();
  await expect(slide(page).locator("[data-row='-1'] [data-typing]")).toBeFocused();
  await page.keyboard.type("Status");
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Deck Markdown")).toHaveValue(/\| Item \| Owner \| Status \| Due \|/);
  const edge = (await page.getByRole("button", { name: "Width of column 1" }).boundingBox())!;
  await page.mouse.move(edge.x + 6, edge.y + 20);
  await page.mouse.down();
  await page.mouse.move(edge.x + 86, edge.y + 20, { steps: 6 });
  await page.mouse.up();
  await expect(page.getByLabel("Deck Markdown")).toHaveValue(/\| Item \{w=1\.\d\} \| Owner \{w=0?\.\d\} \|/);
});

test("Enter in a list goes on to the next point, and an empty one is dropped", async ({ page, github }) => {
  await open(page, github);
  await next(page);
  await next(page);
  await slide(page).getByText("Second").click();
  await page.keyboard.press("Enter");
  await expect(slide(page).locator("[data-row='2'] [data-typing]")).toBeFocused();
  await page.keyboard.type("Third");
  await page.keyboard.press("Enter");
  await expect(slide(page).locator("[data-row='3'] [data-typing]")).toBeFocused();
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Deck Markdown")).toHaveValue(/- \[ \] Second\n- \[ \] Third\n$/);
});

test("a block without texts is edited as Markdown beside it", async ({ page, github }) => {
  await open(page, github, "# Numbers\n:::chart style=column\n- A | 10\n- B | 20\n:::\n");
  await slide(page).locator("[data-block]").click({ position: { x: 40, y: 40 } });
  await tools(page).getByRole("button", { name: "Edit the content" }).click();
  await page.getByLabel("Markdown of this block").fill(":::chart style=column\n- A | 10\n- B | 20\n- Cee | 30\n:::");
  await expect(slide(page)).toContainText("Cee");
  await tools(page).getByRole("button", { name: "Done" }).click();
  expect(await md(page)).toBe("# Numbers\n:::chart style=column\n- A | 10\n- B | 20\n- Cee | 30\n:::\n");
});
