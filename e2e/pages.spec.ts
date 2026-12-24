import type { Page } from "@playwright/test";
import { expect, expectNothingCutOff, openDeck, test } from "./support";

const DECK = ["One", "Two", "Three", "Four"].map((t) => `# ${t}\n- about ${t.toLowerCase()}`).join("\n\n---\n");
const pages = (page: Page) => page.getByRole("navigation", { name: "Slides" });
const order = (page: Page) => pages(page).getByRole("button", { name: /^Slide \d/ }).evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")!.replace(/^Slide \d+: /, "")).join(" "));
const text = (page: Page) => page.getByLabel("Deck Markdown").evaluate((el: HTMLTextAreaElement) => [...el.value.matchAll(/^# (.+)$/gm)].map((m) => m[1]).join(" "));
const thumb = (page: Page, name: string) => pages(page).getByRole("button", { name: new RegExp(`^Slide \\d+: ${name}$`) });
const middle = async (page: Page, name: string) => {
  const b = (await thumb(page, name).boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 3 };
};

test.beforeEach(async ({ page, github }) => {
  github.files["decks/four.md"] = DECK;
  await openDeck(page, "decks/four.md");
});

test("drag a page to another place, and take it back", async ({ page }) => {
  await expect.poll(() => order(page)).toBe("One Two Three Four");
  await thumb(page, "One").evaluate((el) => el.setAttribute("data-mark", ""));
  const [from, to] = [await middle(page, "One"), await middle(page, "Three")];
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 40, from.y);
  await page.mouse.move(to.x, to.y, { steps: 8 });
  // The others make room while it is still held.
  await expect.poll(async () => (await middle(page, "Two")).x).toBeLessThan(from.x + 30);
  await page.mouse.up();
  await expect.poll(() => order(page)).toBe("Two Three One Four");
  expect(await text(page)).toBe("Two Three One Four");
  // The moved slide is the one in view, in the text too.
  await expect(thumb(page, "One")).toHaveAttribute("aria-current", "true");
  await expect(page.locator("[data-current-slide]")).toContainText("about one");
  // It is the same page that was dragged, not another one redrawn.
  await expect(thumb(page, "One")).toHaveAttribute("data-mark", "");
  // Nothing stays shifted.
  expect(await pages(page).locator("[data-unit]").evaluateAll((els) => els.map((e) => getComputedStyle(e).transform).filter((t) => t !== "none"))).toEqual([]);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect.poll(() => order(page)).toBe("One Two Three Four");
});

test("a drag can be called off, and a click is still a click", async ({ page }) => {
  const [from, to] = [await middle(page, "Four"), await middle(page, "One")];
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 8 });
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect.poll(() => order(page)).toBe("One Two Three Four");
  expect(await text(page)).toBe("One Two Three Four");
  await thumb(page, "Three").click();
  await expect(thumb(page, "Three")).toHaveAttribute("aria-current", "true");
  // With the keyboard, and the focus stays on the page moved.
  await thumb(page, "Three").focus();
  await page.keyboard.press("Alt+ArrowLeft");
  await expect.poll(() => order(page)).toBe("One Three Two Four");
  await expect(thumb(page, "Three")).toBeFocused();
  await page.keyboard.press("Alt+ArrowRight");
  await expect.poll(() => order(page)).toBe("One Two Three Four");
});

test("the row scrolls along when a page is dragged to its end", async ({ page, github }) => {
  github.files["decks/many.md"] = Array.from({ length: 30 }, (_, i) => `# S${i + 1}`).join("\n\n---\n");
  await openDeck(page, "decks/many.md");
  const from = await middle(page, "S1");
  const row = (await pages(page).boundingBox())!;
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(row.x + row.width - 6, from.y, { steps: 6 });
  await expect.poll(() => pages(page).evaluate((el) => el.scrollLeft + el.clientWidth >= el.scrollWidth - 2)).toBe(true);
  await page.mouse.up();
  await expect.poll(() => order(page)).toMatch(/^S2 .*S30 S1$/);
});

test("a finger swipes the row, and holds to move a page", async ({ page }) => {
  const [from, to] = [await middle(page, "One"), await middle(page, "Two")];
  const client = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", x?: number) => client.send("Input.dispatchTouchEvent", { type, touchPoints: x == null ? [] : [{ x, y: from.y }] });
  await touch("touchStart", from.x);
  await touch("touchMove", from.x + 40);
  await touch("touchMove", to.x);
  await touch("touchEnd");
  expect(await order(page)).toBe("One Two Three Four");
  // Until the swipe has come to rest.
  await page.waitForTimeout(400);
  await touch("touchStart", from.x);
  await page.waitForTimeout(450);
  for (const f of [0.25, 0.5, 0.75, 1]) await touch("touchMove", from.x + (to.x - from.x) * f);
  await touch("touchEnd");
  await expect.poll(() => order(page)).toBe("Two One Three Four");
});

test("without the pages, slides are moved up and down", async ({ page }) => {
  await page.getByRole("region", { name: "Status" }).getByRole("button", { name: "Pages" }).click();
  await expect(pages(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Move slide up" })).toHaveCount(4);
  await expect(page.getByRole("button", { name: "Move slide up" }).first()).toBeDisabled();
  await page.getByRole("button", { name: "Move slide down" }).first().click();
  await expect.poll(() => text(page)).toBe("Two One Three Four");
  await expectNothingCutOff(page);
});
