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

test("suggestions while typing, like a code editor", async ({ page, github }) => {
  await openDeck(page, "decks/plan.md");
  void github;
  const source = page.getByLabel("Deck Markdown");
  const list = page.getByRole("listbox", { name: "Suggestions" });
  await source.fill("");
  // A block by loose letters; Tab takes it and selects the first thing to fill in.
  await source.pressSequentially("tmln");
  await expect(list.getByRole("option").first()).toContainText("timeline");
  await expectNothingCutOff(page);
  await source.press("Tab");
  await expect(source).toHaveValue(/^:::timeline style=h\n- Q1 2025/);
  await expect(list).toHaveCount(0);
  // The browser's own undo takes it back.
  await source.press("ControlOrMeta+z");
  await expect(source).toHaveValue("tmln");
  // Enter takes what is clearly meant…
  await source.fill("");
  await source.pressSequentially(":::flow style=ppl");
  await expect(list.getByRole("option").first()).toContainText("pipeline");
  await source.press("Enter");
  await expect(source).toHaveValue(":::flow style=pipeline");
  // …and is a new line otherwise.
  await source.fill("");
  await source.pressSequentially("cards");
  await expect(list).toBeVisible();
  await source.press("Enter");
  await expect(source).toHaveValue("cards\n");
  await source.fill("");
  await source.pressSequentially("Just some prose about cards");
  await expect(list).toHaveCount(0);
  // Inside a diagram: tools, arrows, and names already in it. Arrow keys choose, Escape closes.
  await source.fill("```arch\n\n```");
  await source.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(8, 8));
  await source.pressSequentially("nex");
  await expect(list.getByRole("option").first()).toContainText("Next.js");
  await source.press("Tab");
  await source.pressSequentially(" ");
  await expect(list.getByRole("option").first()).toContainText("->");
  await source.press("ArrowDown");
  await source.press("ArrowDown");
  await source.press("Enter");
  await expect(source).toHaveValue("```arch\nNext.js => \n```");
  await expect(list).toBeVisible();
  await source.press("Escape");
  await expect(list).toHaveCount(0);
  await source.pressSequentially("pgs");
  await source.press("ControlOrMeta+Space");
  await list.getByRole("option", { name: /PostgreSQL/ }).click();
  await expect(source).toHaveValue("```arch\nNext.js => PostgreSQL\n```");
});

test("ticking a checklist on the slide, in the editor and while presenting", async ({ page, github }) => {
  await openDeck(page, "decks/plan.md");
  void github;
  const source = page.getByLabel("Deck Markdown");
  await source.fill("");
  // Enter goes on with the list.
  await source.pressSequentially("# Release\n- [ ] Tests pass");
  await source.press("Enter");
  await source.pressSequentially("Notes [written](https://example.com/notes)");
  await expect(source).toHaveValue("# Release\n- [ ] Tests pass\n- [ ] Notes [written](https://example.com/notes)");
  const preview = page.locator("[data-slide-frame]");
  await preview.getByRole("checkbox", { name: "Tests pass" }).first().click();
  await expect(source).toHaveValue(/- \[x\] Tests pass/);
  await expect(preview.getByRole("checkbox", { name: "Tests pass" }).first()).toHaveAttribute("aria-checked", "true");
  // The block's own dialog stays closed.
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Present", exact: true }).click();
  const shown = page.locator(".fixed.inset-0 [data-slide-frame]").first();
  await expect(shown.getByRole("link", { name: "written" })).toHaveAttribute("href", "https://example.com/notes");
  await shown.getByRole("checkbox", { name: /Notes/ }).click();
  await expect(shown.getByRole("checkbox", { name: /Notes/ })).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("Escape");
  await expect(source).toHaveValue(/- \[x\] Tests pass\n- \[x\] Notes/);
});

test("the editor's layout: folded sidebar, slide pager and sizes", async ({ page, github }) => {
  void github;
  await page.goto("/app");
  const side = page.getByRole("complementary", { name: "Navigation" });
  await expect(side.getByText("Repositories")).toBeVisible();
  // Opening a deck folds the sidebar to icons; it opens again on request, and by itself outside the editor.
  await page.locator("main").getByText("decks/tour.md").first().click();
  await expect(page.getByLabel("Deck Markdown")).toBeVisible();
  await expect(side.getByText("Repositories")).toHaveCount(0);
  await side.getByRole("button", { name: "Show files" }).click();
  await expect(side.getByText("Repositories")).toBeVisible();
  await side.getByRole("button", { name: "Fold to icons" }).click();
  // The pager moves the slide and the text.
  const slides = page.getByRole("toolbar", { name: "Slides" });
  await expect(slides).toContainText("1 / ");
  await slides.getByRole("button", { name: "Next slide" }).click();
  await expect(slides).toContainText("2 / ");
  const frame = page.locator("main [data-current-slide] [data-slide-frame], main [data-glide]:not([data-unit]) [data-slide-frame]");
  await expect(frame).toHaveCount(1);
  const width = async () => Math.round((await frame.boundingBox())!.width);
  const fit = await width();
  await slides.getByRole("button", { name: /Slide size/ }).click();
  await page.getByRole("menuitemradio", { name: "50%", exact: true }).click();
  await expect.poll(width).toBeLessThan(fit * 0.55);
  // Along the bottom: the pages (remembered), the caret's place and the size of the text.
  const status = page.getByRole("region", { name: "Status" });
  await expect(status).toContainText(/Ln \d+, Col \d+/);
  const pages = page.getByRole("navigation", { name: "Slides" });
  await expect(pages).toBeVisible();
  // Without the pages, all slides are below each other.
  await status.getByRole("button", { name: "Pages" }).click();
  await expect(pages).toHaveCount(0);
  await expect.poll(() => frame.count()).toBeGreaterThan(2);
  await status.getByRole("button", { name: /Text size/ }).click();
  await page.getByRole("menuitemradio", { name: "150%" }).click();
  await expect(page.getByLabel("Deck Markdown")).toHaveCSS("font-size", "19.5px");
  await page.reload();
  await page.locator("main").getByText("decks/tour.md").first().click();
  await expect.poll(() => frame.count()).toBeGreaterThan(2);
  await expect(pages).toHaveCount(0);
  await status.getByRole("button", { name: "Pages" }).click();
  await expect(pages).toBeVisible();
  await expect(page.getByLabel("Deck Markdown")).toHaveCSS("font-size", "19.5px");
  // Leaving the deck brings the full sidebar back.
  await side.getByRole("button", { name: "Decks", exact: true }).click();
  await expect(side.getByText("Repositories")).toBeVisible();
});
