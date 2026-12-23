import { readFileSync } from "node:fs";
import { join } from "node:path";
import { encodeShare } from "../src/domain/share/codec";
import { expect, IMAGES, settled, test } from "./support";

const md = readFileSync(join(__dirname, "tour.md"), "utf8");
const TITLES = [...md.matchAll(/^# (.+)$/gm)].map((m) => m[1]);

/** Each slide of the tour deck as a share link shows it: covers the slide renderer and the player. */
test("slides in a share link", async ({ page }) => {
  const assets = { "../assets/logo.svg": IMAGES["assets/logo.svg"], "../assets/photo.svg": IMAGES["assets/photo.svg"] };
  const hash = await encodeShare({ v: 1, md, path: "decks/tour.md", name: "tour", created: 0, assets, opts: { notes: false, download: true, present: false } });
  await page.goto(`/v#${hash}`);
  for (const title of TITLES) {
    const slide = page.locator("[data-slide-frame]").filter({ hasText: title }).first();
    await slide.scrollIntoViewIfNeeded();
    await expect(slide).toBeVisible();
    await settled(page);
    await expect(slide).toHaveScreenshot(`${title.toLowerCase().replace(/\W+/g, "-")}.png`);
  }
});
