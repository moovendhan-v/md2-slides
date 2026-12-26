import { describe, expect, it } from "vitest";
import { ANCHORS, archDiagram, bendRoute, GRID, jointAt, parseArch } from "@/domain/arch";
import * as edit from "@/domain/arch/edit";
import { drawioFile } from "@/domain/arch/drawio";
import { archTokens } from "@/domain/arch/highlight";
import { EXAMPLES } from "@/features/playground/examples";

const parse = (code: string) => parseArch(code.split("\n"));
const id = (code: string, name: string) => parse(code).find(name)!.id;
const box = (code: string, name: string) => edit.allItems(parse(code).root).find((i) => i.kind === "group" && i.name === name)!.id;
const arrows = (code: string) => {
  const a = parse(code);
  const name = (i: string) => edit.itemOf(a, i)!.name;
  return a.edges.map((e) => `${name(e.from)}${e.both ? "<" : ""}${{ solid: "-", main: "=", dashed: "--" }[e.kind]}>${name(e.to)}${e.label ? `:${e.label}` : ""}`).sort();
};
const things = (code: string) => {
  const a = parse(code);
  return edit.allItems(a.root).map((i) => `${edit.boxOf(a, i.id).name}/${i.name}`).sort();
};

const APP = "# shop\nUser => Web: HTTPS\nCloud {\n  Web | frontend\n  api = API [go] | rest\n}\nWeb => api\napi -> Redis, Stripe: calls";

describe("editing a diagram in its picture", () => {
  it("changes the icon where a thing is declared, or in the arrow that names it", () => {
    expect(edit.setIcon(APP, id(APP, "api"), "rust")).toContain("  api = API [rust] | rest\n");
    expect(edit.setIcon(APP, id(APP, "api"), undefined)).toContain("  api = API | rest\n");
    expect(edit.setIcon(APP, id(APP, "Redis"), "ph-database")).toContain("api -> Redis [ph-database], Stripe: calls");
    expect(edit.setIcon(APP, box(APP, "Cloud"), "aws")).toContain("Cloud [aws] {");
    // Nothing else is touched.
    expect(edit.setIcon(APP, id(APP, "api"), "rust")!.split("\n").filter((l, i) => l !== APP.split("\n")[i])).toHaveLength(1);
  });

  it("renames in every arrow, and keeps names apart", () => {
    const next = edit.rename(APP, id(APP, "Web"), "Shop, front: end")!;
    expect(next).toContain("User => Shop front end: HTTPS");
    expect(next).toContain("  Shop front end | frontend");
    expect(arrows(next)).toEqual(arrows(APP).map((a) => a.replace("Web", "Shop front end")).sort());
    // A short name stays the short name.
    expect(edit.rename(APP, id(APP, "api"), "Orders")).toContain("api = Orders [go] | rest");
    expect(edit.rename(APP, id(APP, "Web"), "Redis")).toBeNull();
    expect(edit.rename(APP, id(APP, "Web"), "  ")).toBeNull();
    expect(edit.setRole(APP, id(APP, "Redis"), "cache, hot")).toContain("Redis | cache hot, Stripe");
  });

  it("moves things by hand, and back", () => {
    const at = (code: string, name: string) => {
      const d = archDiagram(code.split("\n"));
      const n = d.nodes.find((x) => x.node.name === name)!;
      const o = d.nodes.find((x) => x.node.name === "User")!;
      return [n.cx - o.cx, n.cy - o.cy];
    };
    const [x, y] = at(APP, "Redis");
    const next = edit.nudge(APP, id(APP, "Redis"), 6, 10)!;
    expect(next).toContain("api -> Redis @+6+10, Stripe: calls");
    expect(at(next, "Redis")).toEqual([x + 6 * GRID, y + 10 * GRID]);
    expect(at(next, "Stripe")).toEqual(at(APP, "Stripe"));
    expect(edit.nudge(next, id(next, "Redis"), -6, -10)).toBe(APP);
    const both = edit.nudge(next, box(next, "Cloud"), -3, 4)!;
    expect(both).toContain("Cloud @-3+4 {");
    expect(edit.isMoved(both)).toBe(true);
    expect(edit.tidy(both)).toBe(APP);
    expect(edit.nudge(APP, id(APP, "api"), 9999, 0)).toContain("api = API [go] | rest @+250+0");
  });

  it("lets the boxes follow what is moved in them", () => {
    let code = APP;
    for (const [dx, dy] of [[12, 0], [0, 14], [-40, -30]]) {
      code = edit.nudge(code, id(code, "api"), dx, dy)!;
      const d = archDiagram(code.split("\n"));
      const g = d.groups[0];
      for (const n of d.nodes.filter((x) => ["Web", "API"].includes(x.node.name))) {
        expect(n.x).toBeGreaterThanOrEqual(g.x);
        expect(n.x + n.w).toBeLessThanOrEqual(g.x + g.w);
        expect(n.y).toBeGreaterThan(g.y);
        expect(n.y + n.h).toBeLessThanOrEqual(g.y + g.h);
      }
      for (const r of [...d.nodes, ...d.groups]) expect(Math.min(r.x, r.y)).toBeGreaterThanOrEqual(0);
      expect(d.routes).toHaveLength(4);
    }
  });

  it("points an arrow at something else, also when its line holds more", () => {
    const i = parse(APP).edges.findIndex((e) => e.to === id(APP, "Redis"));
    const next = edit.reattach(APP, i, "to", id(APP, "User"))!;
    expect(arrows(next)).toEqual(["API->Stripe:calls", "API->User:calls", "User=>Web:HTTPS", "Web=>API"]);
    // What only that arrow named is still there.
    expect(things(next)).toEqual(things(APP));
    expect(edit.reattach(APP, i, "to", id(APP, "api"))).toBeNull();
    const chain = "A -> B -> C -> D: x";
    expect(arrows(edit.reattach(chain, 1, "to", id(chain, "D"))!)).toEqual(["A->B", "B->D", "C->D:x"]);
    const back = "A <- B: x";
    expect(edit.reverseEdge(back, 0)).toBe("A -> B: x");
    expect(arrows(edit.setEdge(chain, 2, { kind: "dashed", both: true, label: "sync" })!)).toEqual(["A->B", "B->C", "C<-->D:sync"]);
    expect(arrows(edit.removeEdge(chain, 1)!)).toEqual(["A->B", "C->D:x"]);
    expect(arrows(edit.connect(APP, box(APP, "Cloud"), id(APP, "Stripe"))!)).toContain("Cloud->Stripe");
    expect(edit.connect(APP, box(APP, "Cloud"), id(APP, "Web"))).toBeNull();
  });

  it("removes a thing with its arrows and nothing else", () => {
    const next = edit.remove(APP, id(APP, "api"))!;
    expect(things(next)).toEqual(["/Cloud", "/Redis", "/Stripe", "/User", "Cloud/Web"]);
    expect(arrows(next)).toEqual(["User=>Web:HTTPS"]);
    expect(things(edit.remove(APP, box(APP, "Cloud"))!)).toEqual(["/Redis", "/Stripe", "/User"]);
    const open = edit.remove(APP, box(APP, "Cloud"), true)!;
    expect(things(open)).toEqual(["/API", "/Redis", "/Stripe", "/User", "/Web"]);
    expect(arrows(open)).toEqual(arrows(APP));
    expect(open).toContain("\nWeb | frontend\n");
  });

  it("moves things between boxes", () => {
    const inside = edit.moveInto(APP, id(APP, "Redis"), box(APP, "Cloud"))!;
    expect(things(inside)).toContain("Cloud/Redis");
    expect(arrows(inside)).toEqual(arrows(APP));
    const out = edit.moveInto(APP, id(APP, "api"), "")!;
    expect(out).toContain("}\napi = API [go] | rest\n");
    expect(arrows(out)).toEqual(arrows(APP));
    const two = "A {\n  B {\n    x\n  }\n}\nC {\n  y\n}\nx -> y";
    const nested = edit.moveInto(two, box(two, "B"), box(two, "C"))!;
    expect(nested).toBe("A {\n}\nC {\n  y\n  B {\n    x\n  }\n}\nx -> y");
    expect(edit.moveInto(two, box(two, "A"), box(two, "B"))).toBeNull();
  });

  it("adds things with a name of their own", () => {
    expect(edit.add("", { name: "Redis" })).toEqual({ code: "Redis", ref: "Redis" });
    const next = edit.add(APP, { name: "Redis" }, box(APP, "Cloud"))!;
    expect(next.ref).toBe("Redis 2");
    expect(things(next.code)).toContain("Cloud/Redis 2");
    expect(things(edit.add(APP, { name: "Box", group: true })!.code)).toContain("/Box");
    expect(edit.lineOf(APP, { item: id(APP, "Stripe") })).toBe(7);
    expect(edit.lineOf(APP, { item: id(APP, "api") })).toBe(4);
  });

  it("holds up on every example, whatever is done to it", () => {
    for (const { code, name } of EXAMPLES) {
      const a = parse(code);
      const items = edit.allItems(a.root);
      const same = (next: string | null, what: string) => {
        expect(next, `${name}: ${what}`).not.toBeNull();
        expect(parse(next!).problems, `${name}: ${what}`).toEqual([]);
        return next!;
      };
      for (const i of items) {
        const icon = same(edit.setIcon(code, i.id, "redis"), `icon of ${i.name}`);
        expect(arrows(icon)).toEqual(arrows(code));
        const moved = same(edit.nudge(code, i.id, 3, -2), `move ${i.name}`);
        expect(things(moved)).toEqual(things(code));
        expect(archDiagram(moved.split("\n")).routes, `${name}: arrows after moving ${i.name}`).toHaveLength(a.edges.length);
        expect(edit.tidy(moved).replace(/\s+/g, " ")).toBe(code.replace(/\s+/g, " "));
        const named = same(edit.rename(code, i.id, "Zebra"), `rename ${i.name}`);
        expect(arrows(named)).toHaveLength(a.edges.length);
        const less = same(edit.remove(code, i.id), `remove ${i.name}`);
        const lost = [i, ...(i.kind === "group" ? edit.allItems(i) : [])];
        expect(edit.allItems(parse(less).root).map((x) => x.name).sort(), `${name}: remove ${i.name}`).toEqual(items.filter((x) => !lost.includes(x)).map((x) => x.name).sort());
      }
      a.edges.forEach((_, e) => {
        expect(things(same(edit.removeEdge(code, e), `remove arrow ${e}`))).toEqual(things(code));
        const rest = arrows(edit.removeEdge(code, e)!);
        expect(rest).toHaveLength(a.edges.length - 1);
        expect(arrows(same(edit.setEdge(code, e, { kind: "dashed" }), `arrow ${e}`))).toHaveLength(a.edges.length);
      });
    }
  });

  it("holds an arrow to a side", () => {
    const code = "Cloud {\n  API | rest @+0-3\n}\nWeb -> API -> DB: SQL\nWeb -> Cloud";
    const pinned = edit.reattach(code, 0, "to", "n2", "top-left")!;
    expect(pinned).toBe("Cloud {\n  API | rest @+0-3\n}\nAPI -> DB: SQL\nWeb -> API @top-left\nWeb -> Cloud");
    const i = parse(pinned).edges.findIndex((e) => e.toAt);
    const d = archDiagram(pinned.split("\n"));
    const end = d.routes.find((r) => r.edge === i)!.points.at(-1)!;
    const api = d.nodes.find((n) => n.node.name === "API")!;
    expect(end).toEqual([api.cx - 16, api.cy - 37]);
    // Everything else about the arrow can change, and what was moved can go back.
    expect(edit.setEdge(pinned, i, { kind: "main", label: "go" })).toContain("Web => API @top-left: go");
    expect(edit.reverseEdge(pinned, i)).toContain("API @top-left -> Web");
    expect(edit.rename(pinned, "n2", "Server")).toContain("Web -> Server @top-left");
    expect(edit.tidy(pinned)).toContain("Web -> API @top-left");
    // In the middle of a thing it is free again.
    const id = edit.allItems(parse(pinned).root).find((x) => x.name === "API")!.id;
    expect(edit.reattach(pinned, i, "to", id)).toContain("\nWeb -> API\n");
    expect(edit.connect("A\nB", "n1", "n2", { from: "bottom", to: "left" })).toBe("A\nB\nA @bottom -> B @left");
    expect(edit.connect("A @+1-2\nB @x", "n1", "n2")).toBe("A @+1-2\nB @x\nA -> B @x");
  });

  it("reaches every dot from every dot, without moving anything", () => {
    const base = archDiagram(["A -> B"]);
    for (const from of ANCHORS)
      for (const to of ANCHORS) {
        const d = archDiagram([`A @${from} -> B @${to}`]);
        const [a, b] = d.nodes;
        expect([b.cx - a.cx, b.cy - a.cy]).toEqual([base.nodes[1].cx - base.nodes[0].cx, base.nodes[1].cy - base.nodes[0].cy]);
        const { points } = d.routes[0];
        const [p, q] = [jointAt(a, from), jointAt(b, to)];
        expect(points[0], `${from} to ${to}`).toEqual([p.px, p.py]);
        expect(points.at(-1), `${from} to ${to}`).toEqual([q.px, q.py]);
      }
  });

  it("keeps a line where it was dragged", () => {
    const code = "Web -> API: calls\nCloud {\n  API\n  DB\n  Cache\n}\nAPI -> DB\nAPI --> Cache\nWeb -> Cloud\nWeb -> Cache";
    const base = archDiagram(code.split("\n"));
    const spots = (d: typeof base) => d.nodes.map((n) => [n.node.name, n.cx - d.nodes[0].cx, n.cy - d.nodes[0].cy]);
    let moved = 0;
    for (const r of base.routes)
      for (let piece = 0; piece + 1 < r.points.length; piece++)
        for (const by of [-48, -24, 24, 48]) {
          const next = bendRoute(base, r, {}, piece, { x: by, y: by });
          if (!next) continue;
          moved++;
          const text = edit.setWay(code, r.edge, next.way)!;
          const arch = parse(text);
          expect(arch.problems).toEqual([]);
          const e = arch.edges.findIndex((x) => x.fromAt);
          const d = archDiagram(text.split("\n"));
          expect(spots(d)).toEqual(spots(base));
          // What was shown while dragging is what it becomes, wherever the picture now starts.
          const off = [d.nodes[0].cx - base.nodes[0].cx, d.nodes[0].cy - base.nodes[0].cy];
          expect(d.routes.find((x) => x.edge === e)!.points, text).toEqual(next.points.map((p) => [p.x + off[0], p.y + off[1]]));
          expect(edit.setWay(text, e, null)).not.toContain("@");
        }
    expect(moved).toBeGreaterThan(30);
  });

  it("writes the way of a line after the place it leaves from", () => {
    const one = edit.setWay("A -> B: x", 0, { fromAt: "right", toAt: "left", path: [5, -12] })!;
    expect(one).toBe("A @right+5-12 -> B @left: x");
    expect(parse(one).edges[0]).toMatchObject({ fromAt: "right", toAt: "left", path: [5, -12], label: "x" });
    expect(parse(one).root.children.map((c) => c.name)).toEqual(["A", "B"]);
    expect(parse("A @right+5 -> B").edges[0].path).toBeUndefined();
    expect(parse("B @left <- A @right+5").edges[0]).toMatchObject({ fromAt: "right", path: [5] });
    expect(edit.setEdge(one, 0, { kind: "main" })).toBe("A @right+5-12 => B @left: x");
    expect(edit.rename(one, "n1", "Web")).toBe("Web @right+5-12 -> B @left: x");
    expect(edit.reverseEdge(one, 0)).toBe("B @left -> A @right: x");
    expect(edit.reattach(one, 0, "to", "n2", "top")).toBe("A @right -> B @top: x");
    expect(edit.reattach(one, 0, "to", "n2", "left-top", [5, -12])).toBe("A @right+5-12 -> B @left-top: x");
    expect(edit.isMoved(one)).toBe(true);
    expect(edit.tidy(one)).toBe("A @right -> B @left: x");
    expect(archTokens(one).map(([t]) => t).join("")).toBe(one);
  });

  it("goes along to draw.io", () => {
    const d = archDiagram(edit.nudge("A -> B", "n2", 0, 8)!.split("\n"));
    expect(d.nodes[1].cy - d.nodes[0].cy).toBe(64);
    expect(drawioFile(d, "x", { mode: "light", accent: "#000000", fg: "#000000", muted: "#000000" } as Parameters<typeof drawioFile>[2], () => undefined)).not.toContain("@");
  });
});
