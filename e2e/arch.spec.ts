import { execFileSync } from "node:child_process";
import { copyFileSync, readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { expect, openDeck, settled, test } from "./support";

const DECK = `# The whole system
\`\`\`arch
User => Next.js: HTTPS
Vercel {
  Next.js | frontend
  Hono | api routes
}
Next.js => Hono => PostgreSQL: SQL
Hono -> Stripe, Clerk
Hono <-> Billing: sync
GitHub Actions --> Vercel: deploy
\`\`\`

---
# Beside text
- The queue takes the load
- The worker can fail

|||
\`\`\`arch
API => Kafka => Worker => Redis
\`\`\`

---
# Under other blocks
A line of text, then numbers, then the diagram.

:::stats
- 99.9% | Uptime
- 40 ms | Latency
:::

\`\`\`arch
direction: down
App -> API -> Postgres
\`\`\`

---
# With mistakes
\`\`\`arch
AWS {
  Lambda -> S3
\`\`\`
`;

const open = async (page: Page, github: { files: Record<string, string> }) => {
  github.files["decks/arch.md"] = DECK;
  await openDeck(page, "decks/arch.md");
  await settled(page);
};

const download = async (page: Page, format: string) => {
  await page.getByRole("button", { name: "Export", exact: true }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByText(format, { exact: true }).click();
  const [file] = await Promise.all([page.waitForEvent("download"), dialog.getByRole("button", { name: /^(Export|Download)/ }).last().click()]);
  return file.path();
};

test("PowerPoint keeps a diagram's text, boxes and arrows editable", async ({ page, github }) => {
  await open(page, github);
  const path = await download(page, "PowerPoint");
  const slide = execFileSync("unzip", ["-p", path, "ppt/slides/slide1.xml"], { encoding: "utf8", maxBuffer: 1e8 });
  if (process.env.KEEP) execFileSync("cp", [path, `${process.env.KEEP}/arch.pptx`]);
  for (const text of ["Next.js", "frontend", "Vercel", "HTTPS", "PostgreSQL"]) expect(slide).toContain(`<a:t>${text}</a:t>`);
  // User→Next, Next→Hono, Hono→Postgres, Stripe, Clerk, Billing, Actions→Vercel
  expect(slide.match(/<a:custGeom>/g)).toHaveLength(7);
  expect(slide.match(/<a:tailEnd type="triangle"/g)).toHaveLength(7);
  expect(slide.match(/<a:headEnd type="triangle"/g)).toHaveLength(1);
  expect(slide).toContain('<a:prstDash val="dash"/>');
});

test("an exported HTML file shows diagrams and logos offline", async ({ page, github, context }, info) => {
  await open(page, github);
  const path = await download(page, "HTML presentation");
  if (process.env.KEEP) execFileSync("cp", [path, `${process.env.KEEP}/arch.html`]);
  expect(readFileSync(path).length).toBeLessThan(4e6);
  const viewer = await context.newPage();
  await viewer.route(/^https?:/, (r) => r.abort());
  const file = info.outputPath("arch.html");
  copyFileSync(path, file);
  await viewer.goto(`file://${file}`);
  const diagram = viewer.getByRole("img", { name: /^Architecture diagram: / }).first();
  await expect(diagram).toBeVisible();
  // User and Billing have plain icons, the others and the Vercel box have logos.
  await expect(diagram.locator("img")).toHaveCount(7);
  if (process.env.KEEP) for (let i = 0; i < 4; i++) await viewer.locator("[data-slide-frame]").nth(i).screenshot({ path: `${process.env.KEEP}/html${i}.png` });
});

test("mistakes are pointed out under the diagram and in the editor's list", async ({ page, github }) => {
  await open(page, github);
  await page.getByRole("button", { name: /^Problems/ }).click();
  await page.getByRole("button", { name: /"AWS" is not closed/ }).click();
  await expect(page.locator("[data-current-slide]").getByText('Line 1: "AWS" is not closed. Add a line with }')).toBeVisible();
});
