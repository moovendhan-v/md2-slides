import { readFileSync } from "node:fs";
import type { Locator, Page } from "@playwright/test";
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

const middle = async (l: Locator): Promise<[number, number]> => {
  const b = (await l.boundingBox())!;
  return [b.x + b.width / 2, b.y + b.height / 2];
};
async function drag(page: Page, from: [number, number], to: [number, number]) {
  await page.mouse.move(...from);
  await page.mouse.down();
  await page.mouse.move(from[0] + 8, from[1] + 8, { steps: 3 });
  await page.mouse.move(...to, { steps: 6 });
  await page.mouse.up();
}

test("changing a diagram in its picture changes its text", async ({ page, github }) => {
  void github;
  await page.goto("/playground");
  const text = page.getByLabel("Diagram as text");
  const thing = (name: string) => page.getByRole("button", { name: `${name}, change it` });
  await text.fill("User -> API: calls\nCloud {\n  API | rest\n  Redis\n}\nAPI -> Redis");

  // Click: another icon, another name.
  await thing("Redis").click();
  await page.getByLabel("Search logos and icons").fill("postg");
  await page.getByRole("button", { name: "Use PostgreSQL" }).click();
  await expect(text).toHaveValue(/\n {2}Redis \[postgresql\]\n/);
  await page.getByLabel("Name", { exact: true }).fill("Orders");
  await page.keyboard.press("Enter");
  await expect(text).toHaveValue("User -> API: calls\nCloud {\n  API | rest\n  Orders [postgresql]\n}\nAPI -> Orders");
  await page.keyboard.press("Escape");

  // Drag: a thing, a box, into a box.
  let at = await middle(thing("Orders"));
  await drag(page, at, [at[0] + 30, at[1] + 60]);
  await expect(text).toHaveValue(/Orders \[postgresql\] @\+\d+\+\d+\n/);
  await expect(thing("Orders")).toHaveAttribute("aria-pressed", "true");
  const cloud = (await page.getByRole("button", { name: "Cloud, a box" }).boundingBox())!;
  await drag(page, [cloud.x + 60, cloud.y + 14], [cloud.x + 60, cloud.y + 94]);
  await expect(text).toHaveValue(/Cloud @[+-]\d+\+\d+ \{/);
  await page.getByRole("button", { name: "Tidy up" }).click();
  await expect(text).not.toHaveValue(/@/);
  const api = await middle(thing("API"));
  await drag(page, await middle(thing("User")), [api[0], api[1] + 40]);
  await expect(text).toHaveValue(/\n {2}User\n\}/);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(text).not.toHaveValue(/\n {2}User\n/);

  // An arrow that points at the wrong thing.
  await page.getByRole("button", { name: "Arrow from User to API" }).press("Enter");
  await page.getByRole("button", { name: "Dashed", exact: true }).click();
  await expect(text).toHaveValue(/User --> API: calls/);
  await page.keyboard.press("Escape");
  await drag(page, await middle(page.locator("[data-end=to]")), await middle(thing("Orders")));
  await expect(text).toHaveValue(/User --> Orders: calls/);
  // A new arrow, something new, and gone again.
  await thing("Orders").hover();
  await drag(page, await middle(page.getByRole("button", { name: "Draw an arrow from Orders" })), await middle(thing("User")));
  await expect(text).toHaveValue(/\nOrders @right -> User$/);
  at = await middle(thing("API"));
  await drag(page, await middle(page.getByRole("button", { name: "Add Kafka" })), [at[0], at[1] + 40]);
  await expect(text).toHaveValue(/\n {2}Kafka\n\}/);
  await thing("Kafka").press("Delete");
  await expect(text).not.toHaveValue(/Kafka/);
  await page.keyboard.press("Control+z");
  await expect(text).toHaveValue(/Kafka/);
  // A name is kept when the next thing is clicked right away.
  await thing("Kafka").click();
  await page.getByLabel("Name", { exact: true }).fill("Events");
  await thing("API").click();
  await expect(text).toHaveValue(/\n {2}Events( \[kafka\])?\n/);
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("API");
});

test("a line can be dragged, and its ends too", async ({ page, github }) => {
  void github;
  await page.goto("/playground");
  const text = page.getByLabel("Diagram as text");
  const thing = (name: string) => page.getByRole("button", { name: `${name}, change it` });
  await text.fill("Web -> API: calls\nAPI -> DB");
  await page.getByRole("button", { name: "Arrow from Web to API" }).press("Enter");
  await page.keyboard.press("Escape");
  // Down, sideways, then with the keys; the text keeps it.
  const line = page.getByRole("button", { name: "Arrow from Web to API" });
  const on = await middle(line);
  await drag(page, on, [on[0], on[1] + 60]);
  await expect(text).toHaveValue(/Web @right[+-]\d+\+\d+[+-]\d+ -> API @left: calls/);
  const before = await text.inputValue();
  const across = page.getByRole("button", { name: "Move the line left or right" }).first();
  await across.press("ArrowRight");
  await expect(text).not.toHaveValue(before);
  await line.press("Enter");
  await page.getByRole("button", { name: "Straighten" }).click();
  await expect(text).toHaveValue(/^Web -> API: calls$/m);
  await page.keyboard.press("Escape");
  // The end, with the keys: the side, then the next place on it.
  const end = page.getByRole("button", { name: "Where it reaches API" });
  await end.press("ArrowUp");
  await expect(text).toHaveValue(/Web -> API @top: calls/);
  await end.press("ArrowUp");
  await expect(text).toHaveValue(/Web -> API @top-left: calls/);
  // To the edge of something else, then into its middle: there it finds its own place.
  const db = (await thing("DB").boundingBox())!;
  await drag(page, await middle(page.locator("[data-end=to]")), [db.x + db.width / 2, db.y + 2]);
  await expect(text).toHaveValue(/Web -> DB @top: calls/);
  await drag(page, await middle(page.locator("[data-end=to]")), await middle(thing("DB")));
  await expect(text).toHaveValue(/Web -> DB: calls/);
  // A new one from the bottom of a thing.
  await thing("Web").hover();
  await drag(page, await middle(page.locator("[data-link=bottom]")), await middle(thing("API")));
  await expect(text).toHaveValue(/\nWeb @bottom -> API$/);
  // The same dot, clicked, is for the arrow that is chosen.
  await thing("Web").hover();
  await page.mouse.click(...(await middle(page.locator("[data-link=top]"))));
  await expect(text).toHaveValue(/\nWeb @top -> API$/);
});

test.describe("on a touch screen", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test("a tap opens what can be changed", async ({ page, github }) => {
    void github;
    await page.goto("/playground");
    await page.getByRole("button", { name: "Next.js, change it" }).tap();
    await page.getByRole("button", { name: "Use React" }).tap();
    await expect(page.getByLabel("Diagram as text")).toHaveValue(/Next\.js \[react\] \| frontend/);
  });
});

test("the search and the categories of the templates stay in reach", async ({ page, github, errors }) => {
  void github;
  await page.goto("/app");
  await page.getByRole("complementary", { name: "Navigation" }).getByRole("button", { name: "Templates", exact: true }).click();
  const place = page.getByRole("navigation", { name: "Pages" });
  // Single slides come first.
  await expect(page.locator("main [role=button]").first()).toContainText("1 slide ");
  await page.getByRole("button", { name: "Community", exact: true }).click();
  await expect(place).toContainText(/^1–12 of \d{3}/);
  await page.locator("main > div").first().evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await expect(place).not.toContainText(/^1–12 of/);
  await expect(page.getByPlaceholder("Search templates…")).toBeInViewport();
  await page.getByRole("button", { name: "Category" }).click();
  await page.getByLabel("Search categories").fill("data");
  await page.getByRole("dialog").getByRole("button", { name: "Database", exact: true }).click();
  await expect(page.getByRole("button", { name: "Category: Database" })).toBeInViewport();
  await expect(page.locator("main [role=button]").first()).toContainText("Database");
  await page.getByRole("button", { name: "Show all categories" }).click();
  await expect(place).toContainText(/^1–12 of \d{3}/);
  const other = errors.filter((e) => e !== "tailwind is not defined");
  errors.splice(0, errors.length, ...other);
});
