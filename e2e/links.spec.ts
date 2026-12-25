import { expect, openDeck, test } from "./support";

const DIAGRAM = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="red"/></svg>').toString("base64")}`;

test("a link opens its deck, also on a first visit", async ({ page, github }) => {
  void github;
  await page.addInitScript(() => localStorage.setItem("md2slides-prefs", JSON.stringify({ state: { selectedRepos: {} }, version: 1 })));
  await page.goto("/app?repo=acme/decks&file=decks/plan.md&x=1");
  await expect(page.getByLabel("Deck Markdown")).toHaveValue(/^# Plan/);
  await expect(page).toHaveURL(/\/app\?x=1$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goto("/app?repo=acme/gone&file=a.md");
  await expect(page.getByText("no access to acme/gone")).toBeVisible();
});

test("a diagram of md2arch goes onto a slide, and links back", async ({ page, github }) => {
  github.files["docs/architecture/shop.md"] = "# Shop\n";
  github.files["docs/architecture/shop.checkout.svg"] = DIAGRAM;
  await page.addInitScript(() => (window.open = (url) => ((document.body.dataset.opened = String(url)), null)));
  await openDeck(page, "decks/plan.md");
  const source = page.getByLabel("Deck Markdown");
  await source.fill("---\napp: md2slides\n---\n# Plan\n\n---\n# Second\n");
  await source.press("ControlOrMeta+Home");
  await page.getByRole("button", { name: "Insert", exact: true }).first().click();
  await page.getByRole("button", { name: "Diagram from md2arch…" }).click();
  await expect(page.getByRole("dialog").locator("img")).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: /Checkout/ }).click();
  await expect(source).toHaveValue(/^---\napp: md2slides\n---\n# Plan\n\n!\[Checkout\]\(\.\.\/docs\/architecture\/shop\.checkout\.svg\)\{ar=4:3 w=\d+\}\n/);
  const image = page.locator("[data-slide-drop] [data-slide-frame] img").first();
  await expect(image).toBeVisible();
  await image.click();
  await page.getByRole("button", { name: "Open the diagram in md2arch, in a new tab" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-opened", "https://md2arch.cybertechmind.com/?repo=acme%2Fdecks&file=docs%2Farchitecture%2Fshop.md&branch=main&picture=shop.checkout.svg");
});

test("a link starts a new deck in a repository, with a diagram on it", async ({ page, github }) => {
  github.files["docs/architecture/shop.md"] = "# Shop\n";
  github.files["docs/architecture/shop.checkout.svg"] = DIAGRAM;
  await page.addInitScript(() => localStorage.setItem("md2slides-prefs", JSON.stringify({ state: { selectedRepos: {} }, version: 1 })));
  await page.goto("/app?repo=acme/decks&diagram=docs/architecture/shop.checkout.svg");
  await expect(page.getByLabel("Deck Markdown")).toHaveValue(/title: Checkout\n---\n# Checkout\n\n!\[Checkout\]\(\.\.\/docs\/architecture\/shop\.checkout\.svg\)\{ar=4:3 w=\d+\}/);
  await expect(page.locator("[data-slide-drop] [data-slide-frame] img").first()).toBeVisible();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goto("/app?repo=acme/decks");
  await expect(page.getByLabel("Deck Markdown")).toHaveValue(/# Untitled deck/);
});

test("a link to the site has a picture, and names the site's own address", async ({ page, request }) => {
  await page.goto("/");
  await expect(page.locator("link[rel=canonical]")).toHaveAttribute("href", /^https:\/\/md2slides\.cybertechmind\.com\/?$/);
  const picture = new URL((await page.locator("meta[property='og:image']").getAttribute("content")) ?? "");
  expect(picture.origin).toBe("https://md2slides.cybertechmind.com");
  const res = await request.get(picture.pathname + picture.search);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toBe("image/png");
});
