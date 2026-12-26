import { expect, test } from "@playwright/test";

test("another page can show slides and present them", async ({ page, baseURL }) => {
  // Its own page around the frame, as Md2Magic is.
  await page.route("**/host.html", (r) => r.fulfill({ contentType: "text/html", body: `<iframe title="deck" src="${baseURL}/embed" style="width:1300px;height:700px"></iframe><script>heard=[];addEventListener("message",(e)=>heard.push(e.data))</script>` }));
  await page.goto("/host.html");
  const heard = () => page.evaluate(() => (window as unknown as { heard: { type: string; index?: number; height?: number }[] }).heard);
  const show = (more: object) => page.evaluate((m) => document.querySelector("iframe")!.contentWindow!.postMessage({ type: "md2magic:show", md: "# One\n\n---\n\n# Two\n\nNote: say hello\n", ...m }, "*"), more);
  await expect.poll(async () => (await heard()).map((m) => m.type)).toContain("md2magic:ready");
  await show({ mode: "view", dark: true });
  const deck = page.frameLocator("iframe");
  await expect(deck.locator("[data-slide-frame]")).toHaveCount(2);
  await expect.poll(async () => (await heard()).some((m) => m.type === "md2magic:size" && m.height! > 100)).toBe(true);
  await deck.getByRole("button", { name: /Present from slide 2/ }).click();
  await expect.poll(heard).toContainEqual({ type: "md2magic:open", index: 1 });

  await show({ mode: "present", index: 1 });
  await expect(deck.getByText("Slide 2 of 2")).toBeVisible();
  await expect(deck.getByText("say hello")).toBeVisible();
  await expect.poll(heard).toContainEqual({ type: "md2magic:shown" });
  await deck.getByRole("button", { name: "Exit" }).click();
  await expect.poll(heard).toContainEqual({ type: "md2magic:close" });
});
