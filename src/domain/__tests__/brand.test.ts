import { describe, expect, it } from "vitest";
import { applyKit, EMPTY_KIT, kitJson, parseKit, type BrandKit } from "../brand/kit";
import { assetCandidates, isRepoImage, relativeRef } from "../deck/assets";
import { brightness, buildLook, deckOptions } from "../deck/look";
import { cleanFont } from "../deck/web-fonts";

const KIT: BrandKit = { ...EMPTY_KIT, logo: "assets/brand-logo.svg", accent: "#ff5500", background: "#ffffff", text: "#111827", headingFont: "Poppins", footer: "Acme" };

describe("image paths", () => {
  it("are relative to the deck, then to the repository", () => {
    expect(assetCandidates("decks/q3/main.md", "../img/a.png")).toEqual(["decks/img/a.png", "../img/a.png"]);
    expect(assetCandidates("decks/q3.md", "assets/a.png")).toEqual(["decks/assets/a.png", "assets/a.png"]);
    expect(assetCandidates("decks/q3.md", "/assets/a.png")).toEqual(["assets/a.png"]);
  });
  it("round-trip through the path written in a deck", () => {
    for (const deck of ["a.md", "decks/a.md", "decks/2025/a.md", "assets/a.md"]) {
      const ref = relativeRef(deck, "assets/logo.svg");
      expect(ref).toMatch(/^\.\.?\//);
      expect(assetCandidates(deck, ref)[0]).toBe("assets/logo.svg");
    }
  });
  it("are told apart from addresses and other text", () => {
    expect(isRepoImage("assets/a.PNG")).toBe(true);
    for (const v of ["https://x.dev/a.png", "//x.dev/a.png", "data:image/png;base64,AA", "ACME", "", undefined]) expect(isRepoImage(v)).toBe(false);
  });
});

describe("brand kit", () => {
  it("survives saving and loading", () => expect(parseKit(kitJson(KIT))).toEqual(KIT));
  it("ignores broken files and invalid values", () => {
    expect(parseKit("nope")).toBeNull();
    expect(parseKit("[]")).toBeNull();
    expect(parseKit('{"accent":"red;x","headingFont":"A\\"; }","background":7}')).toEqual(EMPTY_KIT);
  });
  it("writes a deck's front matter once, and again without changes", () => {
    const src = "---\ntitle: Q3\nbodyFont: Lato\n---\n# Hi\nbodyFont: stays\n";
    const out = applyKit(src, KIT, "decks/q3.md");
    expect(out).toContain("logo: ../assets/brand-logo.svg");
    expect(out).toContain("accent: #ff5500");
    // Settings the kit leaves to the theme are cleared, in the front matter only.
    expect(out).not.toContain("bodyFont: Lato");
    expect(out).toContain("# Hi\nbodyFont: stays");
    expect(applyKit(out, KIT, "decks/q3.md")).toBe(out);
  });
  it("adds front matter to decks without any", () => expect(applyKit("# Hi", KIT, "a.md")).toMatch(/^---\n[\s\S]*accent: #ff5500[\s\S]*---\n[\s\S]*# Hi/));
});

describe("own colours and fonts", () => {
  it("replace the theme's, and light backgrounds make a light deck", () => {
    const look = buildLook(deckOptions({ mode: "dark", bgColor: "#ffffff", headingFont: "Poppins" }));
    expect(look.mode).toBe("light");
    expect(look.bgCss).toContain("#ffffff");
    expect(brightness(look.fg)).toBeLessThan(0.4);
    expect(look.headFont).toMatch(/^"Poppins", /);
    expect(look.webFonts).toEqual(["Poppins"]);
  });
  it("leave decks without them alone, and drop unsafe values", () => {
    expect(buildLook(deckOptions({}))).toEqual(buildLook(deckOptions({ bgColor: "url(x)", headingFont: 'x"; }' })));
    expect(cleanFont("Source Sans 3")).toBe("Source Sans 3");
  });
});
