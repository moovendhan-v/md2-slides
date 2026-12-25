import type { Page } from "@playwright/test";
import { expect, openDeck, test } from "./support";

const PIXEL = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

/** Paste or drop a PNG on an element, as the browser reports it. */
const give = (page: Page, selector: string, type: "paste" | "drop" | "dragover", name = "image.png") =>
  page.locator(selector).first().evaluate(
    (el, { type, name, png }) => {
      const data = new DataTransfer();
      data.items.add(new File([Uint8Array.from(atob(png), (c) => c.charCodeAt(0))], name, { type: name.endsWith(".pdf") ? "application/pdf" : "image/png" }));
      const r = el.getBoundingClientRect();
      const at = { bubbles: true, cancelable: true, clientX: r.x + 20, clientY: r.y + 20 };
      const event = type === "paste" ? new ClipboardEvent(type, { ...at, clipboardData: data }) : new DragEvent(type, { ...at, dataTransfer: data });
      el.dispatchEvent(event);
      return event.defaultPrevented;
    },
    { type, name, png: PIXEL },
  );

test("a pasted screenshot is shown, saved to assets and committed", async ({ page, github }) => {
  await openDeck(page, "decks/plan.md");
  await give(page, "body", "paste");
  const source = page.getByLabel("Deck Markdown");
  await expect(source).toHaveValue(/What we do next\.\n\n!\[\]\(\.\.\/assets\/pasted-[\d-]+\.png\)\{ar=1:1 w=35\}\n\n---/);
  await expect(page.locator("[data-slide-frame] img").first()).toHaveAttribute("src", /^data:image\/png/);
  await page.getByRole("button", { name: "Commit 2 changes" }).click();
  await page.getByRole("button", { name: "Push to GitHub" }).click();
  await expect.poll(() => Object.keys(github.files).some((f) => /^assets\/pasted-.*\.png$/.test(f))).toBe(true);
});

test("an image dropped on a slide lands there, and can be undone", async ({ page, github }) => {
  void github;
  await openDeck(page, "decks/plan.md");
  const source = page.getByLabel("Deck Markdown");
  const before = await source.inputValue();
  await give(page, "[data-slide-drop] [data-slide-frame]", "dragover", "Team Photo.png");
  await expect(page.getByText("Add to slide 1")).toBeVisible();
  await give(page, "[data-slide-drop] [data-slide-frame]", "drop", "Team Photo.png");
  await expect(source).toHaveValue(/!\[\]\(\.\.\/assets\/team-photo\.png\)/);
  await page.locator("[data-sonner-toast]").getByRole("button", { name: "Undo" }).click();
  await expect(source).toHaveValue(before);
  await expect(page.getByRole("button", { name: "Commit", exact: true })).toBeVisible();
});

test("other files are turned down without leaving the page", async ({ page, github }) => {
  void github;
  await openDeck(page, "decks/plan.md");
  expect(await give(page, "[data-slide-drop] [data-slide-frame]", "drop", "report.pdf")).toBe(true);
  await expect(page.getByText("Only images and .csv files can be dropped here")).toBeVisible();
});

test("a picture stays inside its slide, also after more edits", async ({ page, github }) => {
  void github;
  await openDeck(page, "decks/plan.md");
  const source = page.getByLabel("Deck Markdown");
  const inside = () =>
    page.locator("[data-slide-drop] [data-slide-frame]").evaluate((f) => {
      const [slide, img] = [f, f.querySelector("img")!].map((e) => e.getBoundingClientRect());
      return img.height > 50 && img.bottom <= slide.bottom && img.top >= slide.top;
    });
  for (const text of ["One", "Two", "Three"]) {
    await source.fill(`# Plan\n${text}\n\n![](../assets/logo.svg)\n`);
    await expect(page.locator("[data-slide-drop] [data-slide-frame]")).toContainText(text);
    await expect.poll(inside).toBe(true);
  }
});
