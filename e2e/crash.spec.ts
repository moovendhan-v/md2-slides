import { expect, openDeck, test } from "./support";

test("a crash shows a way back, keeps the edits and is reported without deck content", async ({ page, github, errors }) => {
  void github;
  const reports: string[] = [];
  await page.route("**/api/error", async (route) => {
    reports.push(route.request().postData() ?? "");
    // The real route must take what the page sends.
    const res = await route.fetch();
    expect(res.status()).toBe(204);
    await route.fulfill({ response: res });
  });
  await openDeck(page, "decks/plan.md");
  const source = page.getByLabel("Deck Markdown");
  await source.fill("# Zebra budget\n");
  await expect(page.getByText("Draft saved")).toBeVisible();

  // Break something the slides need while they render.
  await page.evaluate(() => {
    const w = window as unknown as { real?: typeof Math.min };
    w.real = Math.min;
    Math.min = () => {
      throw new TypeError("Cannot read properties of undefined (reading 'title')");
    };
  });
  await source.fill("# Zebra budget 2\n");
  await expect(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible();
  await expect.poll(() => reports.some((r) => JSON.parse(r).fatal)).toBe(true);
  expect(reports.join()).not.toMatch(/zebra|budget|plan/i);

  await page.evaluate(() => (Math.min = (window as unknown as { real: typeof Math.min }).real));
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(source).toHaveValue("# Zebra budget 2\n");
  errors.length = 0; // this test's own
});
