import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { archDiagram, parseArch, TILE, type Diagram } from "@/domain/arch";
import { drawioFile } from "@/domain/arch/drawio";
import { boxIcon, tileIcon } from "@/domain/arch/icon";
import type { ArchGroup } from "@/domain/arch/parse";
import snippets from "@/data/snippets.json";
import logos from "@/data/arch-logos.generated.json";
import names from "@/data/arch-logo-names.generated.json";

const parse = (s: string) => parseArch(s.split("\n"));
const named = (g: ArchGroup): string[] => g.children.flatMap((c) => (c.kind === "group" ? [`${c.name}{`, ...named(c), "}"] : [c.name]));
const arrows = (s: string) => {
  const a = parse(s);
  const name = new Map<string, string>();
  const walk = (g: ArchGroup) => g.children.forEach((c) => (name.set(c.id, c.name), c.kind === "group" && walk(c)));
  walk(a.root);
  return a.edges.map((e) => [name.get(e.from), e.kind, name.get(e.to), e.label, e.both].filter(Boolean).join(" "));
};

describe("reading ```arch", () => {
  it("reads boxes, names, small text and icons", () => {
    const a = parse("AWS {\n  api = Orders service [go] | grpc\n  VPC {\n    Aurora\n  }\n}\n# a comment\nUser");
    expect(a.problems).toEqual([]);
    expect(named(a.root)).toEqual(["AWS{", "Orders service", "VPC{", "Aurora", "}", "}", "User"]);
    expect((a.root.children[0] as ArchGroup).children[0]).toMatchObject({ name: "Orders service", icon: "go", role: "grpc" });
  });
  it("reads every kind of arrow, chains and lists", () => {
    expect(arrows("A -> B: HTTPS: 443")).toEqual(["A solid B HTTPS: 443"]);
    expect(arrows("A => B => C: SQL")).toEqual(["A main B", "B main C SQL"]);
    expect(arrows("A, B --> C, D")).toEqual(["A dashed C", "A dashed D", "B dashed C", "B dashed D"]);
    expect(arrows("A <-> B\nC <- D")).toEqual(["A solid B true", "D solid C"]);
    expect(arrows("api = Orders service\nWeb -> api\nweb -> orders service")).toEqual(["Web solid Orders service", "Web solid Orders service"]);
  });
  it("keeps hyphens inside names", () => {
    expect(arrows("front-end -> back-end: read-only")).toEqual(["front-end solid back-end read-only"]);
  });
  it("lets an arrow point at a box, but prefers the thing with the same name", () => {
    expect(arrows("Vercel {\n  App\n}\nCI --> Vercel")).toEqual(["CI dashed Vercel"]);
    expect(parse("Kafka {\n  Kafka\n}\nA -> Kafka").problems).toEqual([]);
  });
  it("puts new names from an arrow into the box it is written in", () => {
    expect(named(parse("AWS {\n  Lambda -> S3, User\n}\nUser -> Lambda\nUser").root)).toEqual(["AWS{", "Lambda", "S3", "}", "User"]);
  });
  it("says what is wrong, and where", () => {
    const at = (s: string) => parse(s).problems.map((p) => [p.line, p.msg.split(".")[0]]);
    expect(at("A\nAWS {\n  B")).toEqual([[1, '"AWS" is not closed']]);
    expect(at("A\n}")).toEqual([[1, "This } closes nothing"]]);
    expect(at("A ->")[0][1]).toMatch(/both sides/);
    expect(at("A -> A")[0][1]).toMatch(/itself/);
    expect(at("Redis\nRedis")[0][1]).toMatch(/twice/);
    expect(at("AWS {\n  A\n}\nA -> AWS")[0][1]).toMatch(/inside one another/);
    expect(at("direction: sideways")[0][1]).toMatch(/Unknown direction/);
  });
  it("survives anything half-typed", () => {
    for (const s of ["", " ", "{", "}", "->", "A ->", "-> B", "A -> : x", "=", "[", "[]", "|", "| x", "A [", "a = ", ",", "A , -> B", "A -> ,", "A <-> ", "{{", "A { B }", "direction:", "தமிழ் -> 日本語: 🎉"]) expect(() => archDiagram(s.split("\n"))).not.toThrow();
  });
});

/** What must hold for every drawn diagram. */
function check(d: Diagram, edges: number) {
  expect(d.routes).toHaveLength(edges);
  const tiles = d.nodes.map((n) => ({ x: n.cx - TILE / 2, y: n.cy - TILE / 2, w: TILE, h: TILE, name: n.node.name }));
  const names = d.nodes.map((n) => ({ x: n.cx - n.textW / 2, y: n.cy + TILE / 2, w: n.textW, h: n.h - TILE, name: n.node.name }));
  type Box = (typeof tiles)[number];
  const meet = (a: Omit<Box, "name">, b: Omit<Box, "name">) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 0.5 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 0.5;
  // Things don't cover one another and stay inside the picture.
  d.nodes.forEach((a, i) => d.nodes.slice(i + 1).forEach((b) => expect(meet(a, b), `${a.node.name} / ${b.node.name}`).toBe(false)));
  for (const n of d.nodes) expect(n.x >= -0.5 && n.y >= -0.5 && n.x + n.w <= d.w + 0.5 && n.y + n.h <= d.h + 0.5).toBe(true);
  for (const r of d.routes) {
    for (let k = 0; k + 1 < r.points.length; k++) {
      const [[x1, y1], [x2, y2]] = [r.points[k], r.points[k + 1]];
      expect(x1 === x2 || y1 === y2, "right angles").toBe(true);
      const line = { x: Math.min(x1, x2) - 0.6, y: Math.min(y1, y2) - 0.6, w: Math.abs(x1 - x2) + 1.2, h: Math.abs(y1 - y2) + 1.2 };
      for (const t of [...tiles, ...names]) expect(meet(line, t), `an arrow runs through ${t.name}`).toBe(false);
    }
    if (r.label) for (const t of tiles) expect(meet(r.label, t), `"${r.label.text}" is on ${t.name}`).toBe(false);
  }
}

describe("drawing", () => {
  const blocks: [string, string][] = snippets.filter((s) => s.cat === "Architecture").map((s) => [s.label, s.md]);
  for (const id of readdirSync("community/templates").filter((x) => x.startsWith("arch-"))) {
    blocks.push(...[...readFileSync(`community/templates/${id}/deck.md`, "utf8").matchAll(/```arch\n[\s\S]*?```/g)].map((m, i): [string, string] => [`${id} ${i + 1}`, m[0]]));
  }
  it("has examples to look at", () => expect(blocks.length).toBeGreaterThan(15));
  it.each(blocks)("%s: arrows go around everything", (_, md) => {
    const code = md.split("\n").slice(1, -1);
    const arch = parseArch(code);
    expect(arch.problems).toEqual([]);
    check(archDiagram(code), arch.edges.length);
  });
  // Sixty drawings take a few seconds, longer on a busy machine.
  it("holds for made-up systems of every shape", { timeout: 30_000 }, () => {
    let seed = 7;
    const rnd = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
    for (let k = 0; k < 60; k++) {
      const n = 3 + rnd(10);
      const code: string[] = [];
      let open = 0;
      for (let i = 0; i < n; i++) {
        if (rnd(4) === 0 && open < 2) open = (code.push(`Box ${i} {`), open + 1);
        code.push(`Thing ${i}${rnd(2) ? " | role" : ""}`);
        if (open && rnd(3) === 0) open = (code.push("}"), open - 1);
      }
      while (open--) code.push("}");
      const pairs = new Set<string>();
      for (let i = 0; i < n + 2; i++) pairs.add(`Thing ${rnd(n)} ${["->", "=>", "-->"][rnd(3)]} Thing ${rnd(n)}`);
      for (const p of pairs) if (p.split(/ -?[-=]> /)[0] !== p.split(/ -?[-=]> /)[1]) code.push(rnd(2) ? `${p}: call` : p);
      check(archDiagram(code), parseArch(code).edges.length);
    }
  });
  it("draws the same text the same way", () => {
    const code = ["A -> B, C", "C -> D"];
    const first = JSON.stringify(archDiagram(code));
    for (let i = 0; i < 70; i++) archDiagram([`x${i} -> y`]);
    expect(JSON.stringify(archDiagram(code))).toBe(first);
  });
  it("puts a chain on one straight line", () => {
    const d = archDiagram(["User => Web => API => Postgres"]);
    expect(new Set(d.nodes.map((n) => n.cy)).size).toBe(1);
    expect(d.routes.every((r) => r.points.length === 2)).toBe(true);
  });
});

describe("logos and icons", () => {
  const pic = (name: string, role?: string, icon?: string) => Object.values(tileIcon({ name, role, icon }))[0];
  it("finds brands by the names people use", () => {
    expect(["Next.js", "Postgres", "AWS Lambda", "Amazon S3", "Redis cache", "GitHub Actions", "Orders Postgres", "Apache Kafka", "Node.js API", "Spring Boot", "K8s", "Go service"].map((n) => pic(n))).toEqual([
      "nextjs", "postgresql", "lambda", "s3", "redis", "githubactions", "postgresql", "kafka", "nodejs", "spring", "kubernetes", "go",
    ]);
  });
  it("does not see brands in everyday words", () => {
    expect(["Render farm", "Customer segment", "Notion of time", "Search service", "Orders", "Mobile app"].map((n) => "logo" in tileIcon({ name: n }))).toEqual([false, false, false, false, false, false]);
    expect(boxIcon({ name: "Data" })).toBeNull();
  });
  it("uses what is asked for, then the small text, then a plain icon", () => {
    expect(pic("Orders", undefined, "go")).toBe("go");
    expect(pic("Camera", undefined, "video-camera")).toBe("video-camera");
    expect(pic("Orders", "postgres")).toBe("postgresql");
    expect(pic("Users")).toBe("user");
    expect(pic("Blorp")).toBe("cube");
  });
  it("has a picture for every name it knows, and no scripts in any", () => {
    for (const key of Object.values(names)) expect(logos).toHaveProperty(key);
    expect(JSON.stringify(logos)).not.toMatch(/<script|<foreignObject|\son\w+=|javascript:|https?:\/\/(?!www\.w3\.org)/i);
  });
});

describe("a diagram as a draw.io file", () => {
  const code = ["User -> Shop: buys <now>", "AWS {", "  Private & \"safe\" {", "    Shop [node]", "    Orders | PostgreSQL 16", "  }", "}", "Shop => Orders", "Orders <--> User"];
  const d = archDiagram(code);
  const xml = drawioFile(d, "A & B", { mode: "light", accent: "#2563eb", fg: "#111111", muted: "#555555", background: "#ffffff" }, () => "data:image/svg+xml;base64,AAAA");
  const cells = [...xml.matchAll(/<mxCell ([^>]*?)\/?>/g)].map((m) => Object.fromEntries([...m[1].matchAll(/(\w+)="([^"]*)"/g)].map((a) => [a[1], a[2]])));
  const named = (s: string) => cells.find((c) => c.value?.includes(s))!;
  it("holds everything, boxes with what is in them", () => {
    expect(new Set(cells.map((c) => c.id)).size).toBe(cells.length);
    expect(named("Shop").parent).toBe(named("safe").id);
    expect(named("safe").parent).toBe(named("AWS").id);
    expect(named("User").parent).toBe("1");
    expect(named("Orders").value).toContain("PostgreSQL 16");
  });
  it("connects the arrows", () => {
    const arrows = cells.filter((c) => c.edge);
    expect(arrows.map((a) => [a.source, a.target])).toEqual([["User", "Shop"], ["Shop", "Orders"], ["Orders", "User"]].map((p) => p.map((n) => named(n).id)));
    expect(arrows[2].style).toContain("startArrow=block");
    expect(arrows[2].style).toContain("dashed=1");
  });
  it("escapes names, and has no `;` inside a value of a style", () => {
    expect(xml).toContain('name="A &amp; B"');
    expect(xml).toContain("buys &amp;lt;now&amp;gt;");
    expect(xml).toContain("image=data:image/svg+xml,AAAA;");
    expect(xml).not.toContain(";base64");
  });
});
