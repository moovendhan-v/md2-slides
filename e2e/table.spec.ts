import type { Page } from "@playwright/test";
import { expect, expectNothingCutOff, openDeck, test } from "./support";

const PIXEL = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

/** As Excel copies cells: classes for bold, a hidden row at the end, line breaks in the source, and a picture of it all. */
const EXCEL = {
  html: `<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta name=Generator content="Microsoft Excel 15"><style><!--table {mso-displayed-decimal-separator:"\\.";}
.font5 {color:black;}
td {font-weight:400; font-size:11.0pt;}
.xl65 {font-weight:700;}
--></style></head><body link="#0563C1"><table border=0 cellpadding=0 cellspacing=0 width=256>
<!--StartFragment--><col width=64 span=3>
<tr height=20><td height=20 class=xl65 width=64>City</td><td class=xl65>Sales
  2023</td><td class=xl65>Sales<br> 2024</td></tr>
<tr height=20><td height=20>Berlin</td><td align=right>1,200</td><td align=right><span style='mso-spacerun:yes'> </span>1,450 </td></tr>
<tr height=20><td height=20>Paris &amp; Lyon</td><td align=right>900</td><td align=right>1,100</td></tr>
<tr height=20><td height=20 class=xl65>Total</td><td class=xl65>2,100</td><td class=xl65>2,550</td></tr>
<!--EndFragment--><![if supportMisalignedColumns]><tr height=0 style='display:none'><td width=64></td><td></td><td></td></tr><![endif]>
</table></body></html>`,
  text: 'City\tSales 2023\t"Sales\n2024"\r\nBerlin\t1,200\t 1,450 \r\nParis & Lyon\t900\t1,100\r\nTotal\t2,100\t2,550\r\n',
  image: true,
};
const EXCEL_MD = "| City | Sales 2023 | Sales 2024 |\n|---|---|---|\n| Berlin | 1,200 | 1,450 |\n| Paris & Lyon | 900 | 1,100 |\n| Total | **2,100** | **2,550** |";

/** As Google Sheets does, with a merged cell. */
const SHEETS = {
  html: `<meta charset='utf-8'><google-sheets-html-origin><style type="text/css"><!--td {border: 1px solid #cccccc;}br {mso-data-placement:same-cell;}--></style><table xmlns="http://www.w3.org/1999/xhtml" cellspacing="0" dir="ltr" border="1"><colgroup><col width="100"/><col width="100"/></colgroup><tbody><tr style="height:21px;"><td style="font-weight:bold;" data-sheets-value="{}">Who</td><td style="font-weight:bold;">What</td></tr><tr><td rowspan="2">Ada</td><td>Offer</td></tr><tr><td>Demo</td></tr></tbody></table>`,
  text: "Who\tWhat\nAda\tOffer\n\tDemo",
};

interface Clip {
  html?: string;
  text?: string;
  image?: boolean;
}

/** Paste into what has the focus, as the browser does; without anyone taking it, text goes in as text. */
const paste = (page: Page, clip: Clip) =>
  page.evaluate(
    ({ clip, png }) => {
      const data = new DataTransfer();
      if (clip.html) data.setData("text/html", clip.html);
      if (clip.text) data.setData("text/plain", clip.text);
      if (clip.image) data.items.add(new File([Uint8Array.from(atob(png), (c) => c.charCodeAt(0))], "image.png", { type: "image/png" }));
      const e = new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: data });
      (document.activeElement ?? document.body).dispatchEvent(e);
      if (!e.defaultPrevented && clip.text && document.activeElement?.matches("textarea, input")) document.execCommand("insertText", false, clip.text);
      return e.defaultPrevented;
    },
    { clip, png: PIXEL },
  );

const FRAME = "[data-slide-drop] [data-slide-frame]";
const toast = (page: Page) => page.locator("[data-sonner-toast]").first();

test("cells from Excel become a table on the slide, not a picture of them", async ({ page, github }) => {
  void github;
  await openDeck(page, "decks/plan.md");
  const source = page.getByLabel("Deck Markdown");
  const before = await source.inputValue();
  await paste(page, EXCEL);
  await expect(source).toHaveValue(`# Plan\nWhat we do next.\n\n${EXCEL_MD}\n\n---\n# Second\n- One\n`);
  await expect(page.locator(FRAME).first()).toContainText("Paris & Lyon");
  await expect(toast(page)).toContainText("Table added (3 × 4)");
  await toast(page).getByRole("button", { name: "Undo" }).click();
  await expect(source).toHaveValue(before);
});

test("the pasted table can be shown as a chart, and go back", async ({ page, github }) => {
  void github;
  await openDeck(page, "decks/plan.md");
  const source = page.getByLabel("Deck Markdown");
  await paste(page, EXCEL);
  await toast(page).getByRole("button", { name: "Show as chart" }).click();
  await expect(source).toHaveValue(/:::csv style=column\nCity,Sales 2023,Sales 2024\nBerlin,1200,1450\nParis & Lyon,900,1100\n:::/);
  await page.getByRole("button", { name: "Back to table" }).click();
  await expect(source).toHaveValue(new RegExp(EXCEL_MD.replace(/[|*]/g, "\\$&")));
});

test("a long table starts on the page in view, and each of its pages can be gone to", async ({ page, github }) => {
  void github;
  await openDeck(page, "decks/plan.md");
  const rows = Array.from({ length: 130 }, (_, i) => `<tr><td>Row ${i}</td><td>${i}</td></tr>`).join("");
  await paste(page, { html: `<table>${rows}</table>` });
  await expect(toast(page)).toContainText("30 rows left out");
  const frame = page.locator("[data-slide-drop] [data-slide-frame]").first();
  await expect(frame).toContainText("Row 1");
  await expect(page.getByText(/^1 \/ \d+$/).first()).toBeVisible();
  await page.getByRole("button", { name: "Next slide" }).first().click();
  await expect(page.getByText(/^2 \/ \d+$/).first()).toBeVisible();
  await page.getByRole("button", { name: "Next slide" }).first().click();
  await expect(page.getByText(/^3 \/ \d+$/).first()).toBeVisible();
});

test("in the Markdown it goes in at the caret, and Ctrl+Z takes it back", async ({ page, github }) => {
  void github;
  await openDeck(page, "decks/plan.md");
  const source = page.getByLabel("Deck Markdown");
  const before = await source.inputValue();
  await source.focus();
  await source.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(el.value.length, el.value.length));
  await paste(page, SHEETS);
  await expect(source).toHaveValue(`${before}\n| Who | What |\n|---|---|\n| Ada | Offer |\n|   | Demo |`);
  await page.keyboard.press("ControlOrMeta+z");
  await expect(source).toHaveValue(before);
  // Pasted without formatting, it is the text.
  await paste(page, { text: SHEETS.text });
  await expect(source).toHaveValue(before + SHEETS.text);
});

test("into a table on the slide the cells are filled in, and it grows", async ({ page, github }) => {
  github.files["decks/plan.md"] = "# Plan\n\n| A | B |\n|---|---|\n| 1 | 2 |\n";
  await openDeck(page, "decks/plan.md");
  const source = page.getByLabel("Deck Markdown");
  await page.locator(FRAME).first().getByText("2", { exact: true }).click();
  await expect(page.locator("[data-typing]")).toBeFocused();
  await page.keyboard.press("ControlOrMeta+a");
  // One cell is just text.
  await paste(page, { html: "<table><tr><td>seven</td></tr></table>", text: "seven" });
  await expect(source).toHaveValue(/\| 1 \| seven \|/);
  await paste(page, SHEETS);
  await expect(source).toHaveValue("# Plan\n\n| A | B | New |\n|---|---|---|\n| 1 | Who | What |\n|   | Ada | Offer |\n|   |  | Demo |\n");
  await toast(page).getByRole("button", { name: "Undo" }).click();
  await expect(source).toHaveValue(/\| 1 \| seven \|/);
});

test("over a title the table goes below it, and other text stays text", async ({ page, github }) => {
  void github;
  await openDeck(page, "decks/plan.md");
  const source = page.getByLabel("Deck Markdown");
  await page.locator(FRAME).first().getByText("Plan", { exact: true }).click();
  await expect(page.locator("[data-typing]")).toBeFocused();
  await page.keyboard.press("ControlOrMeta+a");
  await paste(page, { html: "<p>Our <b>big</b> plan</p>", text: "Our big\nplan" });
  await expect(source).toHaveValue(/^# Our big plan\n/);
  await paste(page, EXCEL);
  await expect(source).toHaveValue(new RegExp(`^# Our big plan\\nWhat we do next\\.\\n\\n\\| City`));
  // An article with a table in it is not a table.
  await page.keyboard.press("Escape");
  const now = await source.inputValue();
  await paste(page, { html: `<h1>News</h1>${SHEETS.html}`, text: "News" });
  expect(await source.inputValue()).toBe(now);
});

test("in the document view the table goes below the text that is written", async ({ page, github }) => {
  void github;
  await openDeck(page, "decks/plan.md");
  const view = async (name: string) => {
    await page.getByRole("button", { name: "Views" }).click();
    await page.getByRole("radio", { name, exact: true }).click();
  };
  await view("Document");
  await page.getByLabel("Text", { exact: true }).click();
  await paste(page, EXCEL);
  await expect(page.locator("[data-current-slide]").first()).toContainText("Paris & Lyon");
  await expect(page.getByLabel("Table (Markdown)")).toHaveValue(EXCEL_MD);
  await expectNothingCutOff(page);
  await view("Split");
  await expect(page.getByLabel("Deck Markdown")).toHaveValue(`# Plan\nWhat we do next.\n\n${EXCEL_MD}\n\n---\n# Second\n- One\n`);
});
