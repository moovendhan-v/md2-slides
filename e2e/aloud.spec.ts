import type { Page } from "@playwright/test";
import { expect, test } from "./support";

const MD = `---
transition: none
---
# Why a queue
The shop answers at once

- Nothing is lost
- Every order is saved once
- Workers can pause

Note: Ask who has waited for a page.
@audio 2: Once, and never twice.
@pause 1: 0

---

# Three parts

:::cards
- rocket | Fast | Ready in a second
- shield | Safe | Checked twice
:::

Note: @stop 1

---

# The end
`;

/** Stands in for the voice model: answers every text at once with a short silence. */
const VOICE = `
postMessage({ ready: true });
onmessage = ({ data: { id } }) => {
  const n = 24000 * 0.4, b = new ArrayBuffer(44 + n * 2), v = new DataView(b);
  const s = (at, t) => [...t].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  s(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); s(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 24000, true); v.setUint32(28, 48000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, "data"); v.setUint32(40, n * 2, true);
  postMessage({ id, audio: b }, [b]);
};`;

/** The presenter as Md2Magic shows it. */
async function present(page: Page, md = MD) {
  await page.route("**/voice/*.js", (r) => r.fulfill({ contentType: "text/javascript", body: VOICE }));
  await page.route("**/host.html", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: `<body style="margin:0"><iframe allow="autoplay" src="/embed" style="border:0;width:100vw;height:100vh"></iframe><script>
        addEventListener("message", (e) => e.data.type === "md2magic:ready" && e.source.postMessage({ type: "md2magic:show", md: ${JSON.stringify(md)}, name: "deck", mode: "present", index: 0, dark: true }, "*"));
      </script>`,
    }),
  );
  await page.goto("/host.html");
  const frame = page.frameLocator("iframe");
  await expect(frame.getByRole("button", { name: "Read aloud" })).toBeVisible();
  return frame;
}

test("reads the slides aloud, stops where the notes say so, and marks what it says", async ({ page }) => {
  const frame = await present(page);
  await frame.getByRole("button", { name: "Read aloud" }).click();
  const bar = frame.getByRole("group", { name: "Read aloud" });
  await expect(bar).toContainText("Why a queue. The shop answers at once");
  await expect(bar).toContainText("Nothing is lost");
  const row = (n: number) => frame.locator(`[data-aloud] [data-nth="0"] [data-row="${n}"]`).first();
  await expect(row(0)).toHaveCSS("outline-color", "rgb(59, 130, 246)");
  await expect(row(1)).toHaveCSS("filter", "opacity(0.35)");
  await expect(bar).toContainText("Once, and never twice.");
  // It goes on to the second slide by itself, and waits there after the first card.
  await expect(bar).toContainText("Fast. Ready in a second");
  await expect(bar.getByRole("button", { name: "Play" })).toBeVisible();
  await expect(bar).toContainText("Safe. Checked twice");
  await page.waitForTimeout(700);
  await expect(bar).toContainText("Safe. Checked twice");
  await bar.getByRole("button", { name: "Play" }).click();
  await expect(bar).toContainText("That was the last slide.");
  await expect(frame.locator("[data-aloud]")).toContainText("The end");
});

test("stops after every point or slide, and reads from the point that is clicked", async ({ page }) => {
  const frame = await present(page);
  await frame.getByRole("button", { name: "Read aloud" }).click();
  const bar = frame.getByRole("group", { name: "Read aloud" });
  await bar.getByRole("button", { name: "Pause" }).click();
  await bar.getByRole("button", { name: "Reading options" }).click();
  await frame.getByRole("menuitemradio", { name: "After every point" }).click();
  await frame.locator('[data-aloud] [data-nth="0"] [data-row="2"]').first().click();
  await expect(bar).toContainText("Stopped here. Press Play to go on.");
  await bar.getByRole("button", { name: "Play" }).click();
  await expect(bar).toContainText("Fast. Ready in a second");
  await expect(bar.getByRole("button", { name: "Play" })).toBeVisible();
  await bar.getByRole("button", { name: "Previous point" }).click();
  await expect(bar).toContainText("Three parts");
  await bar.getByRole("button", { name: "Close reading aloud" }).click();
  await expect(bar).toBeHidden();
  await expect(frame.locator("[data-aloud]")).toHaveCount(0);
});

test("reads the speaker notes instead when asked to", async ({ page }) => {
  const frame = await present(page);
  await frame.getByRole("button", { name: "Read aloud" }).click();
  const bar = frame.getByRole("group", { name: "Read aloud" });
  await bar.getByRole("button", { name: "Pause" }).click();
  await bar.getByRole("button", { name: "Reading options" }).click();
  await frame.getByRole("menuitemcheckbox", { name: /Read my notes/ }).click();
  await expect(bar).toContainText("Ask who has waited for a page.");
  // The marks are not notes to read.
  await expect(frame.locator("body")).not.toContainText("@audio 2");
});
