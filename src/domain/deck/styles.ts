/**
 * Deck styles (`style: blueprint`): a whole design in one word. Each has its own drawing behind the
 * slides, and its own label, title and cards. Colours and fonts still come from the deck, so one
 * style looks different in every deck, and every block works in all of them.
 */

export interface StyleColours {
  bg: string;
  fg: string;
  accent: string;
  dark: boolean;
  /** A colour with some transparency. */
  a: (hex: string, alpha: number) => string;
  /** The first colour with some of the second in it. */
  mix: (a: string, b: string, t: number) => string;
}

type Css = Record<string, string | number>;

export interface StyleParts {
  /** CSS layers over the plain background, top one first. */
  layers: string[];
  kicker?: Css;
  title?: Css;
  card?: { bg: string; ring: string };
  /** Padding of the slide in cqw: top right bottom left. */
  pad?: string;
  /** Where the content of a slide with blocks sits. */
  justify?: "center" | "flex-end";
  align?: "center";
  titleScale?: number;
  /** Where the first slide has its title: on the left, at the top, in the middle or at the bottom. Without it, in the centre. */
  cover?: "flex-start" | "center" | "flex-end";
}

const W = 1600;
const H = 900;
/** A drawing as a CSS layer that fills the slide. */
const draw = (body: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${body}</svg>`)}") 0 0/100% 100% no-repeat`;

/** The same "random" numbers every time, so a slide never changes by itself. */
function dice(seed: number) {
  let n = seed;
  return (from: number, to: number) => {
    n = (n * 1103515245 + 12345) % 2147483648;
    return Math.round(from + (n / 2147483648) * (to - from));
  };
}
const times = <T,>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i));

const plain: Css = { background: "none", padding: 0, borderRadius: 0 };
const quiet: Css = { ...plain, letterSpacing: 0, textTransform: "none", fontSize: "1.6cqw" };

const STYLE_PARTS = {
  blueprint: ({ fg, a }: StyleColours) => ({
    layers: [
      draw(`<g fill="none" stroke="${a(fg, 0.5)}" stroke-width="2"><path d="M40 40H1560V860H40Z"/><path d="M40 90V40H90M1510 40H1560V90M1560 810V860H1510M90 860H40V810" stroke-width="7"/><path d="M1240 860V800H1560M1400 800V860" /></g>`),
      `linear-gradient(${a(fg, 0.13)} 1px, transparent 1px) 0 0/10cqw 10cqw`, `linear-gradient(90deg, ${a(fg, 0.13)} 1px, transparent 1px) 0 0/10cqw 10cqw`,
      `linear-gradient(${a(fg, 0.05)} 1px, transparent 1px) 0 0/2cqw 2cqw`, `linear-gradient(90deg, ${a(fg, 0.05)} 1px, transparent 1px) 0 0/2cqw 2cqw`,
    ],
    kicker: { background: "none", borderRadius: 0, boxShadow: `inset 0 0 0 .12cqw ${a(fg, 0.6)}`, color: fg },
    card: { bg: a(fg, 0.04), ring: `inset 0 0 0 .14cqw ${a(fg, 0.55)}` },
    justify: "center" as const,
  }),
  notebook: ({ bg, fg, accent, dark, a, mix }: StyleColours) => ({
    layers: [
      draw(`<path d="M150 0V900" stroke="${a(accent, 0.8)}" stroke-width="4"/>${[150, 450, 750].map((y) => `<circle cx="70" cy="${y}" r="22" fill="${mix(bg, fg, 0.22)}"/>`).join("")}`),
      `repeating-linear-gradient(transparent 0 3.45cqw, ${a(fg, dark ? 0.12 : 0.14)} 3.45cqw 3.55cqw)`,
    ],
    cover: "center" as const,
    kicker: { ...quiet, fontStyle: "italic" },
    title: { display: "inline", background: `linear-gradient(transparent 58%, ${a(accent, 0.4)} 58% 94%, transparent 94%)` },
    card: { bg: mix(bg, dark ? fg : "#ffffff", dark ? 0.08 : 0.8), ring: `inset 0 0 0 1px ${a(fg, 0.12)}, .3cqw .5cqw 1.4cqw rgba(0,0,0,.16)` },
    pad: "5.2 6 5 12.5",
  }),
  loud: ({ bg, fg, accent, a, mix }: StyleColours) => ({
    layers: [draw(`<path d="M1290 0H1600V310Z" fill="${accent}"/><path d="M1290 0L1600 310" stroke="${fg}" stroke-width="9"/><path d="M0 760V900H140Z" fill="${a(fg, 0.92)}"/>`)],
    cover: "center" as const,
    kicker: { background: accent, color: ink(accent), borderRadius: 0, boxShadow: `inset 0 0 0 .25cqw ${fg}`, transform: "rotate(-1.5deg)", fontSize: "1.5cqw", letterSpacing: 0, textTransform: "none", padding: ".7cqw 1.4cqw" },
    title: { fontWeight: 800 },
    card: { bg: mix(bg, brightness(bg) > 0.5 ? "#ffffff" : fg, brightness(bg) > 0.5 ? 0.7 : 0.1), ring: `inset 0 0 0 .28cqw ${fg}, .6cqw .6cqw 0 ${fg}` },
    pad: "5.6 7 5.6 7",
    justify: "center" as const,
    titleScale: 1.1,
  }),
  magazine: ({ fg, accent }: StyleColours) => ({
    layers: [draw(`<path d="M100 52H1500" stroke="${fg}" stroke-width="10"/><path d="M100 68H1500M100 852H1500" stroke="${fg}" stroke-width="2"/>`)],
    cover: "flex-end" as const,
    kicker: { ...plain, letterSpacing: ".2em", color: accent },
    title: { lineHeight: 0.98 },
    card: { bg: "transparent", ring: `inset 0 .22cqw 0 ${fg}` },
    pad: "7.6 6.4 7 6.4",
    justify: "flex-end" as const,
    titleScale: 1.3,
  }),
  console: ({ fg, accent, a }: StyleColours) => ({
    layers: [
      draw(`<rect x="28" y="28" width="1544" height="844" rx="26" fill="none" stroke="${a(accent, 0.55)}" stroke-width="3"/><path d="M28 78H1572" stroke="${a(accent, 0.35)}" stroke-width="2"/><g fill="${a(accent, 0.75)}"><circle cx="64" cy="54" r="8"/><circle cx="92" cy="54" r="8"/><circle cx="120" cy="54" r="8"/></g><path d="M84 806H112V838H84Z" fill="${a(accent, 0.8)}"/>`),
      `repeating-linear-gradient(${a(fg, 0.035)} 0 .12cqw, transparent .12cqw .5cqw)`, `radial-gradient(80% 90% at 50% 45%, ${a(accent, 0.1)}, transparent)`,
    ],
    cover: "center" as const,
    kicker: { ...quiet, fontFamily: '"JetBrains Mono", monospace' },
    title: { color: accent, textShadow: `0 0 2cqw ${a(accent, 0.45)}` },
    card: { bg: a(accent, 0.05), ring: `inset 0 0 0 .12cqw ${a(accent, 0.45)}` },
    pad: "8 6.4 5.4 6.4",
  }),
  circle: ({ fg, accent, bg, a, mix }: StyleColours) => ({
    layers: [draw(`<circle cx="1440" cy="800" r="330" fill="${mix(bg, accent, 0.36)}"/><path d="M100 60H1500" stroke="${fg}" stroke-width="6"/>`)],
    cover: "flex-start" as const,
    kicker: { ...quiet, color: fg, fontWeight: 700 },
    title: { letterSpacing: "-.045em", lineHeight: 0.98 },
    card: { bg, ring: `inset 0 .3cqw 0 ${accent}, inset 0 0 0 1px ${a(fg, 0.14)}` },
    pad: "6.4 6.4 5.6 6.4",
    titleScale: 1.2,
  }),
  neon: ({ bg, fg, accent, a, mix }: StyleColours) => ({
    layers: [
      draw(`<g stroke="${a(accent, 0.38)}" stroke-width="2" fill="none">${[0, 14, 34, 62, 100, 150].map((y) => `<path d="M0 ${745 + y}H1600"/>`).join("")}${times(17, (i) => `<path d="M${800 + (i - 8) * 70} 745L${800 + (i - 8) * 260} 900"/>`).join("")}</g>`),
      `linear-gradient(transparent 50%, ${a(accent, 0.3)} 82.6%, transparent 82.8%)`,
    ],
    kicker: { ...plain, letterSpacing: ".2em" },
    title: { textShadow: `0 0 .6cqw ${a(accent, 0.7)}, 0 0 2.4cqw ${a(accent, 0.7)}` },
    card: { bg: mix(bg, fg, 0.05), ring: `inset 0 0 0 .14cqw ${accent}, 0 0 1.6cqw ${a(accent, 0.4)}` },
  }),
  band: ({ bg, accent, a, mix }: StyleColours) => ({
    layers: [draw(`<path d="M0 0H92V900H0Z" fill="${accent}"/><g fill="${a(mix(accent, bg, 0.55), 0.9)}">${times(9, (i) => `<path d="M0 ${i * 100}L92 ${i * 100 + 50}L0 ${i * 100 + 100}Z"/>`).join("")}</g>`)],
    cover: "center" as const,
    kicker: { background: accent, color: ink(accent), borderRadius: ".4cqw" },
    card: { bg: a(accent, 0.09), ring: `inset .35cqw 0 0 ${accent}` },
    pad: "5.6 6 5.6 11",
    justify: "center" as const,
  }),
  aurora: ({ fg, accent, dark, a, mix }: StyleColours) => ({
    layers: [
      `radial-gradient(45% 60% at 12% 8%, ${a(accent, dark ? 0.5 : 0.4)}, transparent)`, `radial-gradient(50% 65% at 92% 30%, ${a(turn(accent, 60), dark ? 0.4 : 0.34)}, transparent)`,
      `radial-gradient(60% 55% at 60% 108%, ${a(turn(accent, 160), dark ? 0.4 : 0.32)}, transparent)`, `radial-gradient(40% 45% at 5% 100%, ${a(turn(accent, 290), dark ? 0.35 : 0.3)}, transparent)`,
    ],
    kicker: { background: a(fg, 0.1), color: fg, letterSpacing: 0, textTransform: "none", fontSize: "1.45cqw" },
    title: { color: dark ? mix(fg, accent, 0.12) : fg },
    card: { bg: dark ? "rgba(255,255,255,.09)" : "rgba(255,255,255,.62)", ring: `inset 0 0 0 1px ${dark ? "rgba(255,255,255,.18)" : "rgba(255,255,255,.95)"}, 0 .8cqw 2.4cqw rgba(0,0,0,.12)` },
    justify: "center" as const,
  }),
  frame: ({ fg, accent, a }: StyleColours) => ({
    layers: [draw(`<g fill="none" stroke="${accent}"><path d="M36 36H1564V864H36Z" stroke-width="6"/><path d="M54 54H1546V846H54Z" stroke-width="2"/>${[[54, 54, 1, 1], [1546, 54, -1, 1], [54, 846, 1, -1], [1546, 846, -1, -1]].map(([x, y, sx, sy]) => `<path transform="translate(${x} ${y}) scale(${sx} ${sy})" d="M0 86C50 86 86 50 86 0M0 60C34 60 60 34 60 0" stroke-width="3"/>`).join("")}</g>`)],
    kicker: { ...plain, letterSpacing: ".22em" },
    card: { bg: a(fg, 0.04), ring: `inset 0 0 0 .12cqw ${a(accent, 0.55)}` },
    pad: "6.6 9.4 6.4 9.4",
    justify: "center" as const,
    align: "center" as const,
  }),
  waves: ({ bg, accent, mix }: StyleColours) => ({
    layers: [draw([[640, 0.16, 90], [712, 0.32, 70], [790, 0.6, 50]].map(([y, t, h], i) => `<path d="M0 ${y}C${260 + i * 90} ${y - h} ${420 + i * 60} ${y + h} 800 ${y}S${1300 - i * 40} ${y - h} 1600 ${y + i * 14}V900H0Z" fill="${mix(bg, accent, t)}"/>`).join(""))],
    cover: "flex-start" as const,
    kicker: { background: accent, color: ink(accent), letterSpacing: 0, textTransform: "none", fontSize: "1.4cqw" },
    card: { bg: mix(bg, accent, 0.09), ring: `inset 0 0 0 .14cqw ${mix(bg, accent, 0.4)}` },
  }),
  peaks: ({ bg, fg, accent, mix }: StyleColours) => ({
    layers: [draw(`<circle cx="1500" cy="96" r="52" fill="${mix(bg, accent, 0.75)}"/><path d="M0 760L190 600L330 700L560 520L760 720L930 610L1180 790L1380 560L1600 740V900H0Z" fill="${mix(bg, accent, 0.18)}"/><path d="M0 850L240 720L420 810L680 690L900 830L1120 720L1330 840L1500 760L1600 810V900H0Z" fill="${mix(bg, accent, 0.4)}"/><path d="M0 900V872L300 820L620 880L980 830L1300 884L1600 842V900Z" fill="${mix(bg, fg, 0.55)}"/>`)],
    cover: "flex-start" as const,
    kicker: { ...quiet, fontWeight: 700 },
    card: { bg: mix(bg, fg, 0.07), ring: `inset 0 0 0 1px ${mix(bg, fg, 0.18)}` },
  }),
  skyline: ({ bg, accent, mix }: StyleColours) => {
    const d = dice(11);
    const houses = times(20, (i) => ({ x: i * 80, h: d(60, 230), t: i % 3 ? 0.24 : 0.38 }));
    return {
      layers: [draw(houses.map(({ x, h, t }) => `<path d="M${x} ${900 - h}h${74}v${h}h-74z" fill="${mix(bg, accent, t)}"/>${times(Math.floor(h / 46), (r) => `<path d="M${x + 16} ${900 - h + 18 + r * 44}h14v18h-14zM${x + 44} ${900 - h + 18 + r * 44}h14v18h-14z" fill="${(x / 80 + r) % 4 ? mix(bg, accent, 0.7) : bg}"/>`).join("")}`).join(""))],
      cover: "flex-start" as const,
    kicker: { background: "none", boxShadow: `inset 0 0 0 .14cqw ${accent}`, borderRadius: ".3cqw" },
      card: { bg: mix(bg, accent, 0.1), ring: `inset 0 -.28cqw 0 ${accent}` },
    };
  },
  halftone: ({ bg, fg, accent, mix }: StyleColours) => ({
    layers: [draw(times(17, (y) => times(24, (x) => { const r = ((x - 9) / 15 + (y - 5) / 12 - 0.35) * 17; return r > 2 ? `<circle cx="${x * 70 + (y % 2) * 35}" cy="${y * 56}" r="${Math.min(27, r).toFixed(0)}"/>` : ""; }).join("")).join("").replace(/^/, `<g fill="${mix(bg, accent, 0.42)}">`) + "</g>")],
    cover: "flex-start" as const,
    kicker: { background: fg, color: bg, borderRadius: ".3cqw", letterSpacing: 0, transform: "skewX(-8deg)", fontSize: "1.45cqw" },
    title: { transform: "skewX(-3deg)", letterSpacing: ".01em" },
    card: { bg: mix(bg, brightness(bg) > 0.5 ? "#ffffff" : fg, brightness(bg) > 0.5 ? 0.85 : 0.09), ring: `inset 0 0 0 .3cqw ${fg}` },
    titleScale: 1.1,
  }),
  tape: ({ bg, fg, accent, mix }: StyleColours) => ({
    layers: [
      `linear-gradient(${bg}, ${bg}) 0 3cqw/100% calc(100% - 6cqw) no-repeat`,
      `repeating-linear-gradient(-45deg, ${accent} 0 2.4cqw, ${mix(bg, brightness(accent) > 0.5 ? "#000000" : fg, 0.85)} 2.4cqw 4.8cqw)`,
    ],
    kicker: { background: accent, color: ink(accent), borderRadius: 0, letterSpacing: ".06em" },
    card: { bg: mix(bg, fg, 0.06), ring: `inset 0 .3cqw 0 ${accent}` },
    pad: "7 6.4 6.4 6.4",
    justify: "center" as const,
  }),
  contour: ({ bg, accent, mix }: StyleColours) => ({
    layers: [draw(`<g fill="none" stroke="${mix(bg, accent, 0.17)}" stroke-width="3">${times(9, (i) => { const r = 60 + i * 74; return `<path d="M${1290 - r} 520C${1290 - r} ${520 - r * 1.1} ${1290 + r * 0.5} ${520 - r * 1.25} ${1290 + r} ${500 - r * 0.3}S${1290 + r * 0.8} ${520 + r} ${1290} ${520 + r * 0.9}S${1290 - r} ${520 + r * 0.7} ${1290 - r} 520Z"/>`; }).join("")}</g>`)],
    cover: "flex-end" as const,
    kicker: { ...quiet, borderBottom: `.2cqw solid ${accent}` },
    card: { bg: mix(bg, accent, 0.08), ring: `inset 0 0 0 .12cqw ${mix(bg, accent, 0.42)}` },
    justify: "center" as const,
  }),
  circuit: ({ bg, accent, mix }: StyleColours) => ({
    layers: [draw(`<g fill="none" stroke="${mix(bg, accent, 0.45)}" stroke-width="4">${times(6, (i) => `<path d="M1600 ${30 + i * 26}H${1540 - i * 14}l-22 -22h-${40 + (i % 3) * 44}"/><path d="M${40 + i * 30} 900V${872 - (i % 3) * 14}l26 -26h${60 + (i % 3) * 50}"/>`).join("")}</g><g fill="${accent}">${times(6, (i) => `<circle cx="${1540 - i * 14 - 62 - (i % 3) * 44}" cy="${8 + i * 26}" r="7"/><circle cx="${40 + i * 30 + 86 + (i % 3) * 50}" cy="${846 - (i % 3) * 14}" r="7"/>`).join("")}</g>`)],
    cover: "center" as const,
    kicker: { ...plain, fontFamily: '"JetBrains Mono", monospace', letterSpacing: ".04em" },
    card: { bg: mix(bg, accent, 0.09), ring: `inset 0 0 0 .14cqw ${mix(bg, accent, 0.5)}` },
    pad: "5.6 6.4 7 6.4",
  }),
  confetti: ({ bg, accent, a, mix }: StyleColours) => {
    const d = dice(29);
    const inks = [accent, turn(accent, 90), turn(accent, 180), turn(accent, 270)].map((c) => mix(bg, c, 0.7));
    return {
      layers: [draw(times(64, (i) => {
        // Along the edges, so that nothing falls onto the text.
        const x = i % 2 ? d(1360, 1590) : d(0, 1600);
        const y = i % 2 ? d(0, 890) : i % 4 ? d(790, 890) : d(0, 60);
        const s = d(12, 30);
        const c = inks[i % 4];
        return i % 3 === 0 ? `<circle cx="${x}" cy="${y}" r="${s / 2}" fill="${c}"/>` : i % 3 === 1 ? `<rect x="${x}" y="${y}" width="${s * 1.5}" height="${s / 2}" fill="${c}" transform="rotate(${d(0, 180)} ${x} ${y})"/>` : `<path d="M${x} ${y}q${s / 2} -${s} ${s} 0t${s} 0" fill="none" stroke="${c}" stroke-width="6"/>`;
      }).join(""))],
      cover: "center" as const,
    kicker: { background: a(accent, 0.18), letterSpacing: 0, textTransform: "none" as const, fontSize: "1.5cqw" },
      card: { bg: mix(bg, accent, 0.1), ring: `inset 0 0 0 .2cqw ${mix(bg, accent, 0.35)}` },
      pad: "6 15.5 6 6.4",
    };
  },
  sunrise: ({ bg, accent, mix }: StyleColours) => ({
    layers: [draw(`<g fill="${mix(bg, accent, 0.13)}">${times(12, (i) => { const p = (k: number) => { const t = Math.PI + ((i * 2 + k) * Math.PI) / 23; return `${(800 + Math.cos(t) * 1500).toFixed(0)} ${(940 + Math.sin(t) * 1500).toFixed(0)}`; }; return `<path d="M800 940L${p(0)}L${p(1)}Z"/>`; }).join("")}</g><circle cx="800" cy="940" r="230" fill="${mix(bg, accent, 0.3)}"/><circle cx="800" cy="940" r="160" fill="${mix(bg, accent, 0.65)}"/>`)],
    kicker: { ...plain, letterSpacing: ".16em" },
    card: { bg: mix(bg, accent, 0.12), ring: `inset 0 0 0 .16cqw ${mix(bg, accent, 0.45)}` },
    pad: "5 7 6 7",
    align: "center" as const,
  }),
  tiles: ({ bg, fg, accent, mix }: StyleColours) => {
    const d = dice(5);
    const inks = [accent, turn(accent, 150), mix(bg, fg, 0.75), mix(bg, accent, 0.35)];
    const S = 112.5;
    return {
      layers: [draw(times(16, (i) => {
        const x = 1600 - S * (2 - (i % 2));
        const y = Math.floor(i / 2) * S;
        const c = inks[(i + d(0, 3)) % 4];
        return [`<path d="M${x} ${y}h${S}a${S} ${S} 0 0 1 -${S} ${S}z" fill="${c}"/>`, `<circle cx="${x + S / 2}" cy="${y + S / 2}" r="${S / 2}" fill="${c}"/>`, `<path d="M${x} ${y}h${S}v${S}z" fill="${c}"/>`, `<path d="M${x} ${y + S}a${S} ${S} 0 0 1 ${S} -${S}v${S}z" fill="${c}"/>`][d(0, 3)];
      }).join(""))],
      cover: "center" as const,
    kicker: { ...quiet, color: fg, borderLeft: `.7cqw solid ${accent}`, padding: "0 0 0 1cqw" },
      card: { bg: mix(bg, fg, 0.06), ring: `inset 0 -.3cqw 0 ${mix(bg, fg, 0.6)}` },
      pad: "5.6 18.5 5.6 6.4",
      justify: "center" as const,
    };
  },
  stripes: ({ bg, fg, accent, mix }: StyleColours) => ({
    // Five bands that come down on the right and turn the corner.
    layers: [draw(`<g fill="none" stroke-width="22">${times(5, (i) => `<path d="M${1440 + i * 24} 0V${700 + i * 24}Q${1440 + i * 24} ${790 + i * 24} ${1350 + i * 24} ${790 + i * 24}H0" stroke="${mix(bg, turn(accent, i * 16), 0.95 - i * 0.14)}"/>`).join("")}</g>`)],
    cover: "center" as const,
    kicker: { ...quiet, fontWeight: 700 },
    card: { bg: mix(bg, fg, 0.05), ring: `inset 0 .35cqw 0 ${mix(bg, turn(accent, 32), 0.7)}` },
    pad: "4.8 12.5 11.5 6.4",
  }),
  honeycomb: ({ bg, accent, mix }: StyleColours) => ({
    layers: [draw(times(7, (r) => times(4, (c) => {
      const [x, y] = [1600 - c * 104 + (r % 2) * 52, r * 90 - 30];
      const show = c < 3 - Math.abs(r - 1) * 0.6 || (r === 6 && c < 2);
      return show ? `<path d="M${x} ${y}l50 29v58l-50 29l-50 -29v-58z" fill="${mix(bg, accent, 0.14 + ((r * 3 + c * 5) % 6) * 0.12)}"/>` : "";
    }).join("")).join(""))],
    cover: "center" as const,
    kicker: { background: accent, color: ink(accent), borderRadius: 0, clipPath: "polygon(1cqw 0,calc(100% - 1cqw) 0,100% 50%,calc(100% - 1cqw) 100%,1cqw 100%,0 50%)", padding: ".6cqw 2cqw" },
    card: { bg: mix(bg, accent, 0.1), ring: `inset 0 0 0 .16cqw ${mix(bg, accent, 0.4)}` },
    pad: "5.6 14 5.6 6.4",
    justify: "center" as const,
  }),
  pixels: ({ bg, fg, accent, mix }: StyleColours) => {
    const d = dice(17);
    const heights = times(50, () => d(1, 4));
    return {
      layers: [
        draw(`<g shape-rendering="crispEdges">${heights.map((h, x) => times(h, (y) => `<path d="M${x * 32} ${868 - y * 32}h32v32h-32z" fill="${y === h - 1 ? accent : mix(bg, accent, 0.28 + ((x * 7 + y * 3) % 4) * 0.09)}"/>`).join("")).join("")}<path d="M1444 40h80v28h28v28h-136v-28h28z" fill="${mix(bg, fg, 0.18)}"/></g>`),
      ],
      cover: "flex-start" as const,
      kicker: { background: fg, color: bg, borderRadius: 0, fontFamily: '"JetBrains Mono", monospace', letterSpacing: 0 },
      card: { bg: mix(bg, fg, 0.05), ring: `inset 0 0 0 .3cqw ${mix(bg, fg, 0.85)}` },
    };
  },
  terrazzo: ({ bg, fg, accent, mix }: StyleColours) => {
    const d = dice(41);
    const inks = [accent, turn(accent, 40), mix(bg, fg, 0.6), turn(accent, 200)].map((c) => mix(bg, c, 0.62));
    const chip = (x: number, y: number, i: number) => `<path d="M${x} ${y}l${d(18, 44)} ${d(-22, 4)}l${d(8, 30)} ${d(16, 34)}l${d(-28, -6)} ${d(14, 30)}l${d(-34, -14)} ${d(-12, 6)}z" fill="${inks[i % 4]}"/>`;
    return {
      layers: [draw(times(24, (i) => chip(d(0, 150), i * 38, i) + (i % 2 ? chip(d(0, 1560), d(780, 890), i + 1) : "")).join(""))],
      cover: "center" as const,
      kicker: { ...quiet, fontWeight: 700 },
      card: { bg: mix(bg, brightness(bg) > 0.5 ? "#ffffff" : fg, brightness(bg) > 0.5 ? 0.75 : 0.08), ring: `0 .5cqw 1.8cqw rgba(0,0,0,.14)` },
      pad: "5.6 6 7 14.5",
      justify: "center" as const,
    };
  },
  orbit: ({ bg, fg, accent, mix }: StyleColours) => {
    const d = dice(7);
    return {
      layers: [draw(`<g fill="${mix(bg, fg, 0.45)}">${times(60, () => `<circle cx="${d(0, 1600)}" cy="${d(0, 900)}" r="${d(1, 3)}"/>`).join("")}</g><g fill="none" stroke="${mix(bg, accent, 0.4)}" stroke-width="2">${[190, 280, 380].map((r) => `<circle cx="1600" cy="0" r="${r}"/>`).join("")}</g><circle cx="1600" cy="0" r="110" fill="${accent}"/><circle cx="1466" cy="134" r="17" fill="${mix(bg, fg, 0.85)}"/><circle cx="1328" cy="66" r="26" fill="${mix(bg, turn(accent, 170), 0.8)}"/><circle cx="1560" cy="378" r="13" fill="${mix(bg, turn(accent, 60), 0.8)}"/>`)],
      cover: "flex-end" as const,
      kicker: { background: "none", boxShadow: `inset 0 0 0 .12cqw ${mix(bg, accent, 0.6)}` },
      card: { bg: mix(bg, fg, 0.07), ring: `inset 0 0 0 .12cqw ${mix(bg, accent, 0.4)}` },
      justify: "flex-end" as const,
    };
  },
  stage: ({ bg, accent, mix }: StyleColours) => ({
    layers: [draw(`<g>${times(5, (i) => `<path d="M${i * 24} 0h24V${880 - i * 12}q-12 14 -24 0z" fill="${mix(bg, accent, i % 2 ? 0.75 : 0.95)}"/><path d="M${1576 - i * 24} 0h24V${880 - i * 12}q-12 14 -24 0z" fill="${mix(bg, accent, i % 2 ? 0.75 : 0.95)}"/>`).join("")}${times(10, (i) => `<path d="M${i * 160} 0h160q-20 66 -80 66t-80 -66z" fill="${mix(bg, accent, i % 2 ? 0.62 : 0.85)}"/>`).join("")}</g><path d="M700 60H900L1240 900H360Z" fill="${mix(bg, brightness(bg) > 0.5 ? accent : "#ffffff", 0.07)}"/>`)],
    kicker: { ...plain, letterSpacing: ".2em" },
    card: { bg: mix(bg, accent, 0.16), ring: `inset 0 0 0 .14cqw ${mix(bg, accent, 0.6)}` },
    pad: "7.4 11 5 11",
    justify: "center" as const,
    align: "center" as const,
  }),
  ticket: ({ bg, fg, accent, dark, a, mix }: StyleColours) => {
    const edge = mix(bg, accent, 0.9);
    return {
      layers: [draw(`<g fill="${edge}"><path d="M0 0H1600V36H0ZM0 864H1600V900H0Z"/>${times(16, (i) => `<circle cx="0" cy="${30 + i * 56}" r="19"/><circle cx="1600" cy="${30 + i * 56}" r="19"/>`).join("")}</g><path d="M1396 36V864" stroke="${a(fg, 0.4)}" stroke-width="4" stroke-dasharray="4 16" stroke-linecap="round"/><g fill="${a(fg, 0.75)}">${times(26, (i) => `<path d="M1450 ${250 + i * 16}h84v${3 + ((i * 7) % 4) * 3}h-84z"/>`).join("")}</g>`)],
      cover: "center" as const,
      kicker: { background: fg, color: bg, borderRadius: ".3cqw", letterSpacing: ".04em" },
      card: { bg: a(fg, dark ? 0.08 : 0.05), ring: `inset 0 0 0 .14cqw ${a(fg, 0.28)}` },
      pad: "5.6 16 5.6 6.4",
      justify: "center" as const,
    };
  },
  gingham: ({ bg, fg, accent, a, mix }: StyleColours) => ({
    // A tablecloth with a sheet of paper on it.
    layers: [
      `linear-gradient(${bg}, ${bg}) center/calc(100% - 6cqw) calc(100% - 6cqw) no-repeat`,
      `repeating-linear-gradient(${a(accent, 0.45)} 0 1.5cqw, transparent 1.5cqw 3cqw)`, `repeating-linear-gradient(90deg, ${a(accent, 0.45)} 0 1.5cqw, transparent 1.5cqw 3cqw)`,
    ],
    kicker: { ...quiet, fontWeight: 700, borderBottom: `.25cqw dashed ${accent}`, padding: "0 0 .4cqw" },
    card: { bg: mix(bg, accent, 0.08), ring: `inset 0 0 0 .16cqw ${mix(bg, accent, 0.35)}` },
    title: { color: mix(accent, fg, 0.45) },
    pad: "6.4 7.6 6 7.6",
    justify: "center" as const,
    align: "center" as const,
  }),
  metro: ({ bg, fg, accent, mix }: StyleColours) => {
    const inks = [accent, turn(accent, 130), turn(accent, 230)].map((c) => mix(bg, c, 0.9));
    const stop = (x: number, y: number) => `<circle cx="${x}" cy="${y}" r="13" fill="${bg}" stroke="${fg}" stroke-width="6"/>`;
    return {
      layers: [draw(`<g fill="none" stroke-width="16" stroke-linejoin="round" stroke-linecap="round"><path d="M0 800H900L960 850H1600" stroke="${inks[0]}"/><path d="M0 850H700L760 800H1430L1510 720V0" stroke="${inks[1]}"/><path d="M1600 560L1550 510V0" stroke="${inks[2]}"/></g>${[[200, 800], [520, 800], [380, 850], [1080, 850], [1300, 800], [1510, 420], [1510, 180], [1550, 300]].map(([x, y]) => stop(x, y)).join("")}`)],
      cover: "center" as const,
      kicker: { background: inks[0], color: ink(inks[0]), borderRadius: ".3cqw", letterSpacing: 0, textTransform: "none", fontSize: "1.45cqw" },
      card: { bg: mix(bg, fg, 0.05), ring: `inset 0 .4cqw 0 ${inks[1]}` },
      pad: "4.8 9.5 8.6 6.4",
    };
  },
  bricks: ({ bg, accent, mix }: StyleColours) => ({
    layers: [draw(times(20, (r) => times(8 - Math.floor(r / 3) - (r % 2), (c) => `<rect x="${(r % 2 ? 50 : 0) + c * 100 - 56}" y="${862 - r * 44}" width="94" height="38" rx="3" fill="${mix(bg, accent, 0.2 + ((r * 5 + c * 3) % 5) * 0.07)}"/>`).join("")).slice(0, 4).join("") + times(20, (r) => `<rect x="${r % 2 ? 12 : -46}" y="${862 - r * 44}" width="94" height="38" rx="3" fill="${mix(bg, accent, 0.3 + (r % 4) * 0.12)}"/>`).join(""))],
    cover: "center" as const,
    kicker: { background: accent, color: ink(accent), borderRadius: ".3cqw" },
    card: { bg: mix(bg, accent, 0.1), ring: `inset 0 -.4cqw 0 ${mix(bg, accent, 0.55)}` },
    pad: "4.8 6.4 9 10",
  }),
  leaves: ({ bg, accent, mix }: StyleColours) => ({
    layers: [draw([[1600, 900, -45, 1.5], [1440, 930, -20, 1.1], [1640, 740, -75, 1.1], [0, 0, 135, 1.05], [140, -30, 165, 0.75], [-30, 130, 105, 0.75]].map(([x, y, turnBy, size], i) => `<g transform="translate(${x} ${y}) rotate(${turnBy}) scale(${size})"><path d="M0 0C-70 -60 -60 -170 0 -230C60 -170 70 -60 0 0Z" fill="${mix(bg, accent, 0.35 + (i % 3) * 0.18)}"/><path d="M0 0V-200M0 -50L-34 -84M0 -50L34 -84M0 -100L-34 -134M0 -100L34 -134" stroke="${mix(bg, accent, 0.18)}" stroke-width="4" fill="none"/></g>`).join(""))],
    kicker: { ...quiet, fontStyle: "italic", fontSize: "1.8cqw" },
    card: { bg: mix(bg, accent, 0.1), ring: "none" },
    pad: "5.4 9 6 9",
    justify: "center" as const,
    align: "center" as const,
  }),
  ledger: ({ bg, fg, accent, a, mix }: StyleColours) => ({
    // Account paper: banded rows, a double line for the total.
    layers: [
      draw(`<path d="M1330 0V900M1338 0V900M1470 0V900" stroke="${a(accent, 0.55)}" stroke-width="2"/><path d="M0 830H1600M0 838H1600" stroke="${fg}" stroke-width="3"/>`),
      `repeating-linear-gradient(${a(accent, 0.11)} 0 2.6cqw, transparent 2.6cqw 5.2cqw)`,
    ],
    cover: "flex-end" as const,
    kicker: { ...plain, fontFamily: '"JetBrains Mono", monospace', letterSpacing: ".04em" },
    card: { bg, ring: `inset 0 0 0 .14cqw ${mix(bg, fg, 0.7)}, inset 0 -.5cqw 0 ${mix(bg, accent, 0.35)}` },
    pad: "5.2 6.4 7 6.4",
  }),
} satisfies Record<string, (c: StyleColours) => StyleParts>;

export type StyleId = keyof typeof STYLE_PARTS;
export const STYLES = Object.keys(STYLE_PARTS) as StyleId[];

/** Styles with sharp corners, unless the deck asks for round ones. */
const SQUARE = new Set(["loud", "magazine", "circle", "halftone", "tape", "pixels", "stripes", "ledger", "metro", "skyline", "band", "tiles", "bricks"]);
export const styleRadius = (id: string) => (SQUARE.has(id) ? 0 : 12);

export const styleParts = (id: string, c: StyleColours): StyleParts | null => (Object.hasOwn(STYLE_PARTS, id) ? STYLE_PARTS[id as StyleId](c) : null);

function brightness(h: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/** Text that can be read on a colour. */
function ink(on: string) {
  return brightness(on) > 0.55 ? "#111111" : "#ffffff";
}

/** The colour some degrees further round the colour wheel. */
export function turn(hex: string, degrees: number): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  const h = d === 0 ? 0 : max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  const at = (n: number) => {
    const k = (n + (h * 60 + degrees + 720) / 30) % 12;
    return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0");
  };
  return `#${at(0)}${at(8)}${at(4)}`;
}
