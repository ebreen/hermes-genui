import { describe, expect, it } from "vitest";
import { readBlocks } from "../../core/readBlocks";
import type { ChartBlock } from "./read";
import type { ChartSpec } from "./chartData";
import { boxLayout, bubbleLayout, bulletLayout, controlLayout, funnelLayout, gaugeLayout, paretoLayout, radarLayout,
  signed, treemapLayout } from "./statLayout";

const spec = (raw: object): ChartSpec => (readBlocks([{ type: "chart", ...raw }]) as ChartBlock[])[0].spec;

describe("gauge", () => {
  it("writes the low end of the scale on the left and the high end on the right", () => {
    const g = gaugeLayout(spec({ kind: "gauge", series: [{ data: [62] }], min: 0, max: 100, unit: "%" }), 560);
    expect(g.minLabel.text).toBe("0%");
    expect(g.maxLabel.text).toBe("100%");
    expect(g.minLabel.x).toBeLessThan(g.maxLabel.x);
    expect(g.pt(0)[0]).toBeLessThan(g.pt(1)[0]);          // 0 sits at the left end of the arc, 1 at the right
    expect(g.pt(0.5)[1]).toBeLessThan(g.pt(0)[1]);        // the middle is the top of the half circle
  });
  it("draws a value arc that stays on the half circle (never the long way round)", () => {
    const g = gaugeLayout(spec({ kind: "gauge", series: [{ data: [68] }], min: 0, max: 100 }), 560);
    expect(g.arc(0, 0.68)).toMatch(/A [\d.]+ [\d.]+ 0 0 1 /);
    expect(g.arc(0, 1)).toMatch(/A [\d.]+ [\d.]+ 0 0 1 /);
  });
  it("keeps everything inside the drawing, at any width", () => {
    for (const W of [240, 560, 900]) {
      const g = gaugeLayout(spec({ kind: "gauge", series: [{ data: [62] }] }), W);
      expect(g.pt(0)[0] - g.sw / 2).toBeGreaterThanOrEqual(0);
      expect(g.pt(1)[0] + g.sw / 2).toBeLessThanOrEqual(W);
    }
  });
});

describe("radar", () => {
  const radar = (W: number) => radarLayout(spec({ kind: "radar", x: ["Speed", "Cost", "Quality", "Safety", "Reach"],
    series: [{ name: "Now", data: [6, 4, 8, 5, 7] }, { name: "Goal", data: [9, 8, 9, 9, 9] }] }), W);
  it("is not capped at 280px: the web grows with the card", () => {
    expect(radar(720).R).toBeGreaterThan(140);
    expect(radar(720).R).toBeGreaterThan(radar(400).R);
  });
  it("puts each axis name at its corner, pushed outward and anchored away from the centre", () => {
    const r = radar(560);
    expect(r.axes).toHaveLength(5);
    const [top, right] = r.axes;
    expect(top.label).toBe("Speed");
    expect(top.ly).toBeLessThan(r.cy - r.R);              // the first axis points up; its name sits above the tip
    expect(top.anchor).toBe("middle");
    expect(right.lx).toBeGreaterThan(r.cx + r.R * 0.5);   // the second leans right: its name starts beyond the tip
    expect(right.anchor).toBe("start");
    expect(r.axes[3].anchor).toBe("end");                 // leans left: its name ends at the tip
  });
  it("keeps every name inside the drawing", () => {
    for (const a of radar(300).axes) {
      expect(a.lx).toBeGreaterThanOrEqual(0);
      expect(a.lx).toBeLessThanOrEqual(300);
    }
  });
});

describe("pareto", () => {
  const p = paretoLayout(spec({ kind: "pareto", x: ["Late", "Wrong item", "Damaged", "Other"], series: [{ data: [40, 25, 10, 5] }] }), 560);
  it("has a count axis from zero and a value on every bar", () => {
    expect(p.ticks[0]).toBe(0);
    expect(p.ticks.length).toBeGreaterThanOrEqual(3);
    expect(p.items.map((i) => i.valueLabel)).toEqual(["40", "25", "10", "5"]);
    expect(p.yAt(p.ticks[p.ticks.length - 1])).toBeLessThanOrEqual(p.top + 0.5);
  });
  it("accumulates to 100% on its own scale", () => {
    expect(p.items.map((i) => Math.round(i.cum * 100))).toEqual([50, 81, 94, 100]);
    expect(p.cumTicks.at(-1)).toBe(1);
  });
});

describe("control", () => {
  const data = [...Array(19).fill(10), 40];
  const c = controlLayout(spec({ kind: "control", x: data.map((_, i) => `W${i + 1}`), series: [{ data }] }), 560);
  it("marks the point outside the limits, and only that one", () => {
    expect(c.points.filter((p) => p.out).map((p) => p.i)).toEqual([19]);
    expect(c.points[19].out).toBe("above");
  });
  it("writes x labels that fit, first and last included", () => {
    expect(c.xLabels[0]).toBe(0);
    expect(c.xLabels.length).toBeGreaterThan(2);
    expect(c.xLabels.length).toBeLessThan(20);
  });
  it("keeps the limits and every point on the scale", () => {
    for (const y of [c.uclY, c.lclY, ...c.points.map((p) => p.y)]) {
      expect(y).toBeGreaterThanOrEqual(c.top - 0.5);
      expect(y).toBeLessThanOrEqual(c.base + 0.5);
    }
  });
});

describe("bubble", () => {
  const b = bubbleLayout(spec({ kind: "bubble", x: [1, 5, 9], labels: ["Alpha", "Beta", "Gamma"],
    series: [{ name: "Margin", data: [10, 30, 20] }, { name: "Revenue", data: [5, 100, 40] }] }), 560);
  it("pads the scale for the largest bubble so nothing leaves the plot", () => {
    for (const d of b.dots) {
      expect(d.cx - d.r).toBeGreaterThanOrEqual(b.left);
      expect(d.cx + d.r).toBeLessThanOrEqual(b.right);
      expect(d.cy - d.r).toBeGreaterThanOrEqual(b.top);
      expect(d.cy + d.r).toBeLessThanOrEqual(b.base);
    }
  });
  it("has axes and names, and sizes by area", () => {
    expect(b.xTicks.length).toBeGreaterThanOrEqual(2);
    expect(b.yTicks.length).toBeGreaterThanOrEqual(2);
    expect(b.dots.map((d) => d.name)).toEqual(["Alpha", "Beta", "Gamma"]);
    expect(b.dots[1].r).toBeGreaterThan(b.dots[2].r);
    expect(b.dots[2].r).toBeGreaterThan(b.dots[0].r);
  });
});

describe("box", () => {
  const b = boxLayout(spec({ kind: "box", x: ["A", "B"], series: [{ data: [1, 2, 3, 4, 5, 9] }, { data: [4, 5, 6, 7] }] }), 560);
  it("has a value scale and the five numbers per group", () => {
    expect(b.ticks.length).toBeGreaterThanOrEqual(3);
    expect(b.groups[0]).toMatchObject({ label: "A", n: 6, min: 1, max: 9 });
    expect(b.groups[0].med).toBe(3.5);
    expect(b.groups[1].med).toBe(5.5);
    expect(b.yAt(b.groups[0].max)).toBeGreaterThanOrEqual(b.top);
  });
});

describe("funnel and bullet", () => {
  it("funnel keeps its stage order, centres each bar and reads conversion from the stage before", () => {
    const f = funnelLayout(spec({ kind: "funnel", x: ["Visit", "Signup", "Pay"], series: [{ data: [1000, 300, 60] }] }), 560);
    expect(f.rows.map((r) => r.label)).toEqual(["Visit", "Signup", "Pay"]);
    expect(f.rows.map((r) => r.conv)).toEqual([null, 30, 20]);
    expect(f.rows[0].w).toBeGreaterThan(f.rows[1].w);
    expect(f.rows[1].x + f.rows[1].w / 2).toBeCloseTo(f.rows[0].x + f.rows[0].w / 2, 3);
  });
  it("bullet puts actual and target on one scale", () => {
    const b = bulletLayout(spec({ kind: "bullet", x: ["Sales", "NPS"], series: [{ data: [70, 40] }, { data: [90, 30] }] }), 560);
    expect(b.rows[0].barW).toBeLessThan(b.rows[0].targetX! - b.rows[0].x);
    expect(b.rows[1].barW).toBeGreaterThan(b.rows[1].targetX! - b.rows[1].x);
    expect(b.ticks.length).toBeGreaterThanOrEqual(3);
  });
});

describe("treemap as a heatmap", () => {
  const heat = spec({ kind: "heatmap", title: "Sectors", x: ["IT", "Banks", "Auto", "Pharma"], series: [{ data: [30, 40, 20, 10] }],
    change: [1.8, -2.3, 0.2, -0.1] });
  const t = treemapLayout(heat, 560);
  it("answers to heatmap and keeps the signed change", () => {
    expect(heat.type).toBe("treemap");
    expect(heat.change).toEqual([1.8, -2.3, 0.2, -0.1]);
    expect(t.heat).toBe(true);
  });
  it("sizes by weight, colours up green and down red, deeper for the bigger move", () => {
    const by = Object.fromEntries(t.tiles.map((x) => [x.label, x]));
    expect(by.Banks.w * by.Banks.h).toBeGreaterThan(by.IT.w * by.IT.h);           // weight 40 vs 30
    expect(by.IT.fill).toContain("--hb-good");
    expect(by.Banks.fill).toContain("--hb-bad");
    expect(by.Banks.depth).toBeGreaterThan(by.IT.depth);                          // 2.3 > 1.8
    expect(by.IT.depth).toBeGreaterThan(by.Auto.depth);
    expect(by.Auto.fill).toContain("--hb-good");                                  // +0.2 is still up
  });
  it("keeps the sign in every label", () => {
    const labels = t.tiles.map((x) => x.changeText);
    expect(labels).toEqual(expect.arrayContaining(["+1.8%", "−2.3%"]));
    expect(signed(-2.3, "%")).toBe("−2.3%");
    expect(signed(0, "%")).toBe("0%");
  });
  it("sizes by the absolute move when there is no weight", () => {
    const s = spec({ kind: "treemap", x: ["A", "B"], change: [-4, 1] });
    const m = treemapLayout(s, 560);
    expect(s.sizeBy).toBe("move");
    const [a, b] = ["A", "B"].map((l) => m.tiles.find((x) => x.label === l)!);
    expect(a.w * a.h / (b.w * b.h)).toBeCloseTo(4, 0);
    expect(a.changeText).toBe("−4%");
  });
  it("treats a signed first series under the name heatmap as the change", () => {
    const s = spec({ kind: "heatmap", x: ["A", "B"], series: [{ data: [3, -1] }] });
    expect(s.change).toEqual([3, -1]);
    expect(s.sizeBy).toBe("move");
  });
  it("tiles tile the field without overlap and every tile has its words for a tooltip", () => {
    const area = t.tiles.reduce((a, x) => a + x.w * x.h, 0);
    expect(area).toBeGreaterThan(t.W * t.H * 0.95);                               // less only the 1px gaps
    expect(area).toBeLessThanOrEqual(t.W * t.H);
    for (const a of t.tiles) {
      expect(a.x).toBeGreaterThanOrEqual(0);
      expect(a.x + a.w).toBeLessThanOrEqual(t.W);
      expect(a.y + a.h).toBeLessThanOrEqual(t.H);
      for (const b of t.tiles) if (a !== b) expect(a.x + a.w <= b.x + 0.01 || b.x + b.w <= a.x + 0.01 || a.y + a.h <= b.y + 0.01 || b.y + b.h <= a.y + 0.01).toBe(true);
    }
    expect(t.tiles.every((x) => x.tip.length > 0)).toBe(true);
  });
  it("a small tile drops its words but keeps a tooltip", () => {
    const s = spec({ kind: "treemap", x: ["Big", "Tiny"], series: [{ data: [1000, 1] }] });
    const m = treemapLayout(s, 560);
    const tiny = m.tiles.find((x) => x.label === "Tiny")!;
    expect(tiny.showLabel).toBe(false);
    expect(tiny.tip).toContain("Tiny");
  });
  it("a plain treemap is one theme colour in strengths, never a rainbow", () => {
    const s = spec({ kind: "treemap", x: ["A", "B", "C"], series: [{ data: [3, 2, 1] }] });
    const m = treemapLayout(s, 560);
    expect(m.heat).toBe(false);
    expect(m.tiles.every((x) => x.fill.includes("--hb-accent"))).toBe(true);
  });
});
