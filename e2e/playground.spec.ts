import { readFileSync } from "node:fs";
import { expect, expectNothingCutOff, test } from "./support";

const diagram = /^Architecture diagram/;

test("the playground works without an account, and saves after signing in", async ({ page, github }) => {
  // Signed out: the server knows nobody.
  await page.route("**/api/auth/me", (r) => r.fulfill({ json: { user: null } }));
  await page.goto("/playground");
  const text = page.getByLabel("Diagram as text");
  await expect(page.getByRole("img", { name: diagram })).toContainText("Next.js");
  await expectNothingCutOff(page);
  await page.getByRole("button", { name: "Empty" }).click();
  await expect(text).toHaveValue("");
  await text.pressSequentially("Shop -> postg");
  await page.getByRole("option", { name: /PostgreSQL/ }).click();
  await expect(page.getByRole("img", { name: diagram })).toContainText("PostgreSQL");
  await page.getByRole("button", { name: /The main path/ }).click();
  await expect(text).toHaveValue("Shop -> PostgreSQL\nWeb => API");
  await page.getByLabel("Name of the diagram").fill("My shop");
  // An example replaces it, and it comes back.
  await page.getByRole("button", { name: "AWS", exact: true }).click();
  await expect(page.getByRole("img", { name: diagram })).toContainText("Fargate");
  await page.getByRole("button", { name: "Undo" }).click();
  // Kept in this browser.
  await expect(page.getByLabel("Name of the diagram")).toHaveValue("My shop");
  await page.reload();
  await expect(text).toHaveValue("Shop -> PostgreSQL\nWeb => API");
  const save = async (format: string) => {
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export" }).click();
    await page.getByRole("menuitem", { name: format, exact: true }).click();
    const file = await download;
    return { name: file.suggestedFilename(), data: readFileSync(await file.path()) };
  };
  expect((await save("Picture")).name).toBe("my-shop.png");
  await page.getByRole("button", { name: "White background" }).click();
  const drawio = await save("draw.io");
  expect(drawio.name).toBe("my-shop.drawio");
  const xml = drawio.data.toString();
  expect(xml).toContain('background="#ffffff"');
  // A brand's logo, and an icon as a picture.
  expect(xml).toContain("image=data:image/svg+xml,");
  expect(xml).toContain("image=data:image/png,");
  expect(xml.match(/edge="1"/g)).toHaveLength(2);
  const pptx = await save("PowerPoint");
  expect(pptx.name).toBe("my-shop.pptx");
  expect(pptx.data.subarray(0, 2).toString()).toBe("PK");

  await page.getByRole("button", { name: "Save as slide" }).click();
  await expect(page.getByRole("dialog").getByRole("link", { name: "Continue with GitHub" })).toHaveAttribute("href", "/api/auth/github/login");
  // Signed in, GitHub leads back to the app.
  await page.unroute("**/api/auth/me");
  void github;
  await page.goto("/app");
  await expect(page.getByLabel("Deck Markdown")).toHaveValue(/## My shop\n```arch\nShop -> PostgreSQL\nWeb => API\n```/);
  await expect(page.locator("[data-current-slide]").getByRole("img", { name: diagram })).toContainText("PostgreSQL");
  // Only once.
  expect(await page.evaluate(() => localStorage.getItem("md2slides-playground-save"))).toBeNull();
});

test("the playground inside the app, and on a phone", async ({ page, github }) => {
  void github;
  await page.goto("/app");
  await page.getByRole("complementary", { name: "Navigation" }).getByRole("button", { name: "Diagram playground" }).click();
  await page.getByRole("button", { name: "AI assistant" }).click();
  await expect(page.getByRole("img", { name: diagram })).toContainText("Qdrant");
  await page.getByRole("button", { name: "Save as slide" }).click();
  await expect(page.getByLabel("Deck Markdown")).toHaveValue(/## AI assistant\n```arch/);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/playground");
  await expect(page.getByRole("img", { name: diagram })).toBeVisible();
  await expectNothingCutOff(page);
});

test("templates load as you scroll", async ({ page, github, errors }) => {
  void github;
  await page.goto("/app");
  await page.getByRole("complementary", { name: "Navigation" }).getByRole("button", { name: "Templates", exact: true }).click();
  await page.getByRole("tab", { name: "Community" }).or(page.getByRole("button", { name: "Community", exact: true })).first().click();
  const pager = page.getByRole("navigation", { name: "Pages" });
  await expect(pager).toContainText(/^1–12 of \d{2,}/);
  const cards = page.locator("main [data-slide-frame]");
  await expect.poll(() => cards.count()).toBeGreaterThan(11);
  const loaded = () => page.locator("main [role=button] [data-slide-frame]").count();
  await page.locator("main > div").first().evaluate((el) => el.scrollBy(0, 2600));
  await expect(pager).not.toContainText(/^1–12 of/);
  // What is in view is drawn, not the whole list.
  await expect.poll(() => page.locator("main [role=button]").evaluateAll((els) => els.filter((e) => { const b = e.getBoundingClientRect(); return b.top < innerHeight && b.bottom > 60; }).length)).toBeGreaterThan(2);
  expect(await loaded()).toBeLessThanOrEqual(36);
  await page.getByPlaceholder("Search templates…").fill("zzzz");
  await expect(page.getByText("No templates match")).toBeVisible();
  // Custom layouts load Tailwind from its CDN, which these tests don't reach.
  const other = errors.filter((e) => e !== "tailwind is not defined");
  errors.splice(0, errors.length, ...other);
});
