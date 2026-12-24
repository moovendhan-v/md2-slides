import { expect, expectNothingCutOff, openDeck, settled, test } from "./support";

test("list of decks", async ({ page, github }) => {
  void github;
  await page.goto("/app");
  await expect(page.locator("main [data-slide-frame]")).toHaveCount(2);
  await settled(page);
  await expect(page).toHaveScreenshot("decks.png");
});

test("a repository with many decks loads as you scroll, and has pages to jump to", async ({ page, github }) => {
  for (let i = 1; i <= 60; i++) github.files[`talks/talk-${String(i).padStart(2, "0")}/deck.md`] = `# Talk number ${i}\n`;
  const fetched = new Set<string>();
  page.on("request", (r) => r.url().includes("/api/github/file") && fetched.add(new URL(r.url()).searchParams.get("path") ?? ""));
  await page.goto("/app");
  const main = page.locator("main");
  const covers = main.locator("[data-slide-frame]");
  await expect(covers).toHaveCount(24);
  await expect(main.getByText("1–12 of 62 decks")).toBeVisible();
  // Only the decks around the view are loaded, and nothing is called new that is on GitHub.
  expect([...fetched].filter((p) => p.startsWith("talks/")).length).toBeLessThanOrEqual(24);
  await expect(main.getByText("New", { exact: true })).toHaveCount(0);
  // Scrolling loads the next decks and moves the page number along.
  const talk = (n: number) => main.getByRole("button", { name: new RegExp(`Talk number ${n} `) });
  await main.locator("[data-page-start='0']").hover();
  await expect(async () => {
    await page.mouse.wheel(0, 500);
    await expect(main.getByRole("button", { name: "Page 3" })).toHaveAttribute("aria-current", "page", { timeout: 100 });
  }).toPass();
  await expect(main.getByText("25–36 of 62 decks")).toBeVisible();
  await expect(talk(24).locator("[data-slide-frame]")).toBeVisible();
  expect(fetched.has("talks/talk-60/deck.md")).toBe(false);
  // A page number jumps there, and page 1 goes back to the top.
  await main.getByRole("button", { name: "Page 6" }).click();
  await expect(talk(60).locator("[data-slide-frame]")).toBeInViewport();
  await expect(main.getByRole("button", { name: "Page 6" })).toHaveAttribute("aria-current", "page");
  await main.getByRole("button", { name: "Page 1", exact: true }).click();
  await expect(main.getByLabel("Find a deck")).toBeInViewport();
  await main.getByLabel("Find a deck").fill("talk-07");
  await expect(covers).toHaveCount(1);
  await expect(main.getByText("Talk number 7").first()).toBeVisible();
});

test("editor", async ({ page, github }) => {
  void github;
  await openDeck(page);
  await expect(page).toHaveScreenshot("editor.png");
  await page.getByRole("button", { name: "Design" }).click();
  await expect(page.getByText("Slide appearance")).toBeVisible();
  await expect(page).toHaveScreenshot("editor-design.png");
});

for (const width of [390, 768, 1024, 1280, 1440])
  test(`nothing is cut off at ${width}px`, async ({ page, github }) => {
    void github;
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/app");
    await expect(page.getByRole("button", { name: "New deck" }).last()).toBeVisible();
    await expectNothingCutOff(page);
    await openDeck(page);
    await expectNothingCutOff(page);
    if (width === 390) await expect(page).toHaveScreenshot("editor-phone.png");
  });

test("typing changes the slide, and pushing commits it", async ({ page, github }) => {
  await openDeck(page, "decks/plan.md");
  await page.getByLabel("Deck Markdown").fill("# Changed title\nNew text");
  await expect(page.locator("[data-slide-frame]").first()).toContainText("Changed title");
  await page.getByRole("button", { name: "Commit 1 change" }).click();
  await expect(page.getByRole("dialog")).toContainText("decks/plan.md");
  await page.getByRole("button", { name: "Push to GitHub" }).click();
  await expect(page.getByRole("button", { name: "Commit", exact: true })).toBeVisible();
  expect(github.commits).toHaveLength(1);
  expect(github.files["decks/plan.md"]).toContain("# Changed title");
});

test("edits survive a refresh", async ({ page, github }) => {
  void github;
  await openDeck(page, "decks/plan.md");
  await page.getByLabel("Deck Markdown").fill("# Not committed yet");
  await page.reload();
  await expect(page.getByRole("dialog")).toContainText("decks/plan.md");
  await expect(page.getByRole("dialog")).toHaveScreenshot("restore.png");
  await page.getByRole("button", { name: "Restore" }).click();
  await expect(page.getByLabel("Deck Markdown")).toHaveValue("# Not committed yet");
});

test("brand kit", async ({ page, github }) => {
  await openDeck(page, "decks/plan.md");
  await page.getByRole("button", { name: "Design" }).click();
  await page.getByRole("button", { name: /Set up your brand kit/ }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Logo text or image address").fill("assets/logo.svg");
  await dialog.getByLabel("Accent colour code").fill("#e11d48");
  await dialog.getByLabel("Background colour code").fill("#fff7ed");
  await expect(dialog.getByAltText("Your logo")).toBeVisible();
  await settled(page);
  await expect(dialog).toHaveScreenshot("brand-kit.png");
  await dialog.getByRole("button", { name: "Save brand kit" }).click();
  await expect(page.getByLabel("Deck Markdown")).toHaveValue(/logo: \.\.\/assets\/logo\.svg\naccent: #e11d48\nbgColor: #fff7ed/);
  await page.getByRole("button", { name: "Commit 2 changes" }).click();
  await page.getByRole("button", { name: "Push to GitHub" }).click();
  await expect.poll(() => Object.keys(github.files)).toContain(".md2slides/brand.json");
});

test("presenter", async ({ page, github }) => {
  void github;
  await openDeck(page);
  await page.getByRole("button", { name: "Present", exact: true }).click();
  // The clock runs.
  const mask = [page.getByText(/^\d+:\d\d(:\d\d)?$/)];
  await settled(page);
  await expect(page).toHaveScreenshot("presenter.png", { mask });
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".fixed [data-slide-frame]").first()).toContainText("Cards and numbers");
  await page.keyboard.press("o");
  await expect(page.locator("[data-slide-frame]").filter({ hasText: "Own colours" }).last()).toBeVisible();
  await settled(page);
  await expect(page).toHaveScreenshot("presenter-overview.png", { mask });
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(page.getByLabel("Deck Markdown")).toBeVisible();
});
