import { expect, test } from "./support";

const DOC = "---\napp: md2docs\n---\n# Shop\n\nThe text of the document.\n\n## Talk\n\n```md2slides\n# How we sell\n\n---\n\n## Why a queue\n\n- Nothing is lost\n```\n\n## Numbers\n\n```md2slides\n# Three numbers\n```\n\nThe end.\n";

test("the slides of a document are edited on their own", async ({ page, github }) => {
  github.files["docs/shop.md"] = DOC;
  await page.goto("/app?repo=acme/decks&file=docs/shop.md");
  const source = page.getByLabel("Deck Markdown");
  await expect(source).toHaveValue(/^# How we sell[\s\S]*<!-- slides 2: Numbers -->\n\n# Three numbers/);
  await expect(source).not.toHaveValue(/The text of the document/);
  await expect(page.getByText("These are the slides in docs/shop.md")).toBeVisible();
  // The line between the two places is not on a slide.
  await expect(page.locator("[data-slide-frame]").getByText(/slides 2/)).toHaveCount(0);

  await source.fill((await source.inputValue()).replace("Three numbers", "Four numbers"));
  // Someone writes in the document meanwhile.
  github.files["docs/shop.md"] = DOC.replace("The end.", "Written by someone else.");
  await page.getByRole("button", { name: "Commit 1 change" }).click();
  await page.getByRole("button", { name: "Push to GitHub" }).click();
  await expect.poll(() => github.commits.length).toBe(1);
  expect(github.files["docs/shop.md"]).toBe(DOC.replace("Three numbers", "Four numbers").replace("The end.", "Written by someone else."));
});
