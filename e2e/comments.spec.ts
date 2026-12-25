import type { Page } from "@playwright/test";
import { decodeShare } from "../src/domain/share/codec";
import { expect, openDeck, test } from "./support";

const DECK = "# Growth\nHow we did\n\n- Sales are up\n- Costs are down\n\nNote: smile\n\n---\n# Second\nEnd\n";
const frame = (page: Page) => page.locator("[data-slide-drop] [data-slide-frame]").first();
const panel = (page: Page) => page.getByRole("complementary", { name: "Comments" });
const source = (page: Page) => page.getByLabel("Deck Markdown");

test("a block is commented on, answered, resolved, and committed", async ({ page, github }) => {
  github.files["decks/plan.md"] = DECK;
  await openDeck(page, "decks/plan.md");
  await frame(page).getByText("Sales are up").click();
  await page.getByRole("button", { name: "Comment", exact: true }).click();
  await expect(panel(page)).toContainText("On the list of slide 1");
  await expect(page.getByLabel("Write a comment…")).toBeFocused();
  await page.keyboard.type("Which quarter?");
  await page.keyboard.press("Control+Enter");
  await expect(source(page)).toHaveValue(/\n<!-- @demo \S+Z: Which quarter\? -->\n- Sales are up\n/);
  await expect(frame(page)).not.toContainText("Which quarter");
  await expect(page.getByRole("button", { name: "Comments (1 open)" })).toBeVisible();

  await page.getByRole("button", { name: "1 comment on the list" }).click();
  await page.getByLabel("Reply…").fill("Q3\nand Q4");
  await panel(page).getByRole("button", { name: "Reply", exact: true }).click();
  await expect(source(page)).toHaveValue(/\? -->\n<!-- re @demo \S+Z: Q3<br>and Q4 -->\n- Sales/);

  await panel(page).getByRole("button", { name: "Resolve", exact: true }).click();
  await expect(panel(page)).toContainText("No open comments");
  await expect(page.getByRole("button", { name: "1 comment on the list" })).toHaveCount(0);
  await panel(page).getByRole("button", { name: "Resolved 1" }).click();
  await expect(panel(page)).toContainText("and Q4");
  await panel(page).getByRole("button", { name: "Open again" }).click();
  await expect(source(page)).toHaveValue(/<!-- @demo \S+Z: Which/);

  await panel(page).getByRole("button", { name: "commit", exact: true }).click();
  await page.getByRole("button", { name: "Push to GitHub" }).click();
  await expect.poll(() => github.commits.length).toBe(1);
  expect(github.files["decks/plan.md"]).toContain("Which quarter?");
});

test("the slide in view is commented on with the keyboard, and the comment can be changed and deleted", async ({ page, github }) => {
  github.files["decks/plan.md"] = DECK;
  await openDeck(page, "decks/plan.md");
  await page.keyboard.press("Control+Alt+m");
  await expect(page.getByLabel("Write a comment…")).toBeFocused();
  await page.keyboard.type("Too long");
  await page.keyboard.press("Control+Enter");
  await expect(source(page)).toHaveValue(/- Costs are down\n\n<!-- @demo \S+Z: Too long -->\n\nNote: smile/);
  await panel(page).getByRole("button", { name: "Edit or delete" }).click();
  await page.getByRole("menuitem", { name: "Edit" }).click();
  await expect(page.getByLabel("Edit the comment")).toBeFocused();
  await page.getByLabel("Edit the comment").fill("Too short");
  await page.keyboard.press("Control+Enter");
  await expect(source(page)).toHaveValue(/: Too short -->/);
  await panel(page).getByRole("button", { name: "Edit or delete" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await expect(source(page)).toHaveValue(DECK);
  await page.locator("[data-sonner-toast]").getByRole("button", { name: "Undo" }).click();
  await expect(source(page)).toHaveValue(/: Too short -->/);
});

test("comments of others are shown, and are not in a share link", async ({ page, github }) => {
  github.files["decks/plan.md"] = DECK.replace("- Sales", "<!-- @ana 2026-12-25T10:30Z: Secret doubt -->\n- Sales");
  await openDeck(page, "decks/plan.md");
  await page.getByRole("button", { name: "Comments (1 open)" }).click();
  await expect(panel(page)).toContainText("ana");
  await expect(panel(page)).toContainText("On the list");
  await expect(panel(page).getByRole("button", { name: "Edit or delete" })).toHaveCount(0);
  await page.getByRole("button", { name: "Share", exact: true }).click();
  const link = page.getByLabel("Share link");
  await expect(link).toHaveValue(/\/v#/);
  const payload = await decodeShare((await link.inputValue()).split("#")[1]);
  expect(payload.md).toContain("Sales are up");
  expect(payload.md).not.toContain("Secret");
});

test("a comment pushed by someone else meanwhile is kept", async ({ page, github }) => {
  github.files["decks/plan.md"] = DECK;
  await openDeck(page, "decks/plan.md");
  await page.keyboard.press("Control+Alt+m");
  await page.keyboard.type("Mine");
  await page.keyboard.press("Control+Enter");
  await expect(source(page)).toHaveValue(/Mine/);
  github.files["decks/plan.md"] = DECK.replace("- Sales", "<!-- @ana 2026-12-25T10:30Z: Theirs -->\n- Sales");
  await page.keyboard.press("Control+s");
  await page.getByRole("button", { name: "Push to GitHub" }).click();
  await expect.poll(() => github.commits.length).toBe(1);
  expect(github.files["decks/plan.md"]).toContain("Theirs");
  expect(github.files["decks/plan.md"]).toContain("Mine");
  await expect(source(page)).toHaveValue(/Theirs/);
});

test("nothing is pushed over a change to the same line", async ({ page, github }) => {
  github.files["decks/plan.md"] = DECK;
  await openDeck(page, "decks/plan.md");
  await source(page).fill(DECK.replace("How we did", "Mine"));
  github.files["decks/plan.md"] = DECK.replace("How we did", "Theirs");
  await page.keyboard.press("Control+s");
  await page.getByRole("button", { name: "Push to GitHub" }).click();
  await expect(page.locator("[data-sonner-toast]")).toContainText("also changed on GitHub");
  expect(github.commits).toHaveLength(0);
  await expect(source(page)).toHaveValue(/Mine/);
});
