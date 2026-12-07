import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pinLocale } from "../../lib/locale.testing";
import { readBlocks } from "../../core/readBlocks";
import { Blocks } from "../../core/Blocks";
import { serializeSvg } from "../../lib/export";
import chartCss from "./chart.css?raw";

beforeEach(() => pinLocale("en-US"));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// One board per new kind: the data a model would write.
const BOARDS: Record<string, object> = {
  gauge: { kind: "gauge", title: "Uptime", series: [{ data: [62] }], min: 0, max: 100, target: 75, unit: "%" },
  bullet: { kind: "bullet", title: "Quota", x: ["Sales", "NPS"], series: [{ data: [70, 40] }, { data: [90, 30] }] },
  funnel: { kind: "funnel", title: "Signup", x: ["Visit", "Signup", "Pay"], series: [{ data: [1000, 300, 60] }] },
  pareto: { kind: "pareto", title: "Defects", x: ["Late", "Wrong", "Damaged"], series: [{ data: [40, 25, 10] }] },
  radar: { kind: "radar", title: "Fit", x: ["Speed", "Cost", "Quality", "Safety"], series: [{ name: "Now", data: [6, 4, 8, 5] }] },
  control: { kind: "control", title: "Cycle time", x: [...Array(12)].map((_, i) => `W${i + 1}`),
    series: [{ data: [10, 11, 10, 9, 10, 10, 11, 10, 9, 10, 10, 40] }] },
  bubble: { kind: "bubble", title: "Deals", x: [1, 5, 9], labels: ["Alpha", "Beta", "Gamma"],
    series: [{ name: "Margin", data: [10, 30, 20] }, { name: "Revenue", data: [5, 100, 40] }] },
  box: { kind: "box", title: "Latency", x: ["A", "B"], series: [{ data: [1, 2, 3, 4, 5, 9] }, { data: [4, 5, 6, 7] }] },
  treemap: { kind: "treemap", title: "Spend", x: ["Rent", "Food", "Fun"], series: [{ data: [50, 30, 20] }] },
  heatmap: { kind: "heatmap", title: "Sectors", x: ["IT", "Banks", "Auto"], series: [{ data: [30, 40, 20] }], change: [1.8, -2.3, 0.2] },
};

const draw = (raw: object) => render(<Blocks blocks={readBlocks([{ type: "chart", ...raw }])} />);

describe.each(Object.entries(BOARDS))("%s", (name, raw) => {
  it("draws one svg at the measured width, never a stretched box", () => {
    const { container } = draw(raw);
    const svg = container.querySelector("figure svg.hb-chart-svg") as SVGSVGElement;
    expect(svg).not.toBeNull();
    const [, , w] = svg.getAttribute("viewBox")!.split(" ").map(Number);
    expect(w).toBe(560);                                  // unmeasured jsdom width: the layout's own width, 1 unit = 1px
    expect(svg.getAttribute("viewBox")).not.toBe("0 0 100 100");
    expect(container.innerHTML).not.toContain("preserveAspectRatio");
    expect(container.querySelectorAll("svg.hb-chart-svg")).toHaveLength(1);
  });

  it("takes its colours from the theme: no hex, no fixed white", () => {
    const { container } = draw(raw);
    const paints = [...container.querySelectorAll("svg *")].flatMap((el) =>
      ["fill", "stroke"].map((a) => el.getAttribute(a)).concat([(el as SVGElement).style?.fill, (el as SVGElement).style?.stroke]));
    for (const p of paints.filter(Boolean)) {
      expect(p).not.toMatch(/#[0-9a-f]{3,8}\b/i);
      expect(p).not.toMatch(/^(white|black|rgb)/i);
    }
  });

  it("feeds the shared hover card from the keyboard, and Enter opens the shared detail", () => {
    const { container } = draw(raw);
    const svg = container.querySelector("svg.hb-chart-svg") as SVGSVGElement;
    expect(svg.getAttribute("tabindex")).toBe("0");
    expect(container.querySelector(".hb-tip-on")).toBeNull();
    fireEvent.keyDown(svg, { key: "ArrowRight" });
    const tip = container.querySelector(".hb-tip.hb-tip-on");
    expect(tip, `${name}: a picked datum shows the card`).not.toBeNull();
    expect(tip!.querySelector(".hb-tip-title")!.textContent).not.toBe("");
    fireEvent.keyDown(svg, { key: "Enter" });
    const dialog = container.querySelector(".hb-chart-detail[role=dialog]");
    expect(dialog, `${name}: Enter opens the detail`).not.toBeNull();
    expect(dialog!.querySelectorAll(".hb-detail-row").length).toBeGreaterThan(0);
    fireEvent.keyDown(container.querySelector(".hb-overlay-close")!, { key: "Escape" });
    expect(container.querySelector(".hb-chart-detail")).toBeNull();
    fireEvent.keyDown(svg, { key: "Escape" });
    expect(container.querySelector(".hb-tip-on")).toBeNull();
  });

  it("is exportable like the other charts: one picture, a title and a source line in the shared shell", () => {
    const { container } = draw({ ...raw, source: "Acme" });
    const figure = container.querySelector("figure.hb-card.hb-chart") as HTMLElement;
    expect(figure.querySelector(".hb-chart-title")!.textContent).toBe((raw as { title: string }).title);
    expect(figure.querySelector(".hb-chart-source")!.textContent).toBe("Acme");
    const svg = figure.querySelector("svg")!;
    const doc = serializeSvg(svg as SVGSVGElement);
    expect(doc).toContain("<svg");
    expect(doc).toMatch(/width="560"/);
  });
});

describe("what each kind now shows", () => {
  const texts = (c: HTMLElement) => [...c.querySelectorAll("svg text")].map((t) => t.textContent);

  it("pareto: a count axis and the value on each bar", () => {
    const t = texts(draw(BOARDS.pareto).container);
    for (const v of ["0", "40", "25", "10"]) expect(t).toContain(v);
    expect(t).toEqual(expect.arrayContaining(["Late", "Wrong", "Damaged"]));
  });
  it("control: x labels and the out-of-limit point marked", () => {
    const { container } = draw(BOARDS.control);
    expect(texts(container)).toEqual(expect.arrayContaining(["W1"]));
    const out = container.querySelectorAll("circle.hb-control-out");
    expect(out).toHaveLength(1);
    expect(out[0].getAttribute("fill")).toBe("var(--hb-bad)");
    expect(container.textContent).toContain("1 outside");
  });
  it("bubble: axes and the names", () => {
    const t = texts(draw(BOARDS.bubble).container);
    expect(t).toEqual(expect.arrayContaining(["Alpha", "Beta", "Gamma"]));
    expect(t.filter((s) => /^\d+$/.test(s ?? "")).length).toBeGreaterThanOrEqual(4);   // numbers on both axes
  });
  it("box: a value scale", () => {
    const { container } = draw(BOARDS.box);
    expect(container.querySelectorAll("text.hb-chart-tick").length).toBeGreaterThanOrEqual(3);
  });
  it("radar: the axis names at its corners, not in a row beneath", () => {
    const { container } = draw(BOARDS.radar);
    const names = [...container.querySelectorAll("svg text.hb-radar-name")];
    expect(names.map((n) => n.textContent)).toEqual(["Speed", "Cost", "Quality", "Safety"]);
    expect(container.querySelector(".hb-radar-axes")).toBeNull();
    const ys = new Set(names.map((n) => n.getAttribute("y")));
    expect(ys.size).toBeGreaterThan(1);
  });
  it("gauge: the low end of the scale on the left", () => {
    const { container } = draw(BOARDS.gauge);
    const lo = container.querySelector("text.hb-gauge-min")!, hi = container.querySelector("text.hb-gauge-max")!;
    expect(lo.textContent).toBe("0%");
    expect(hi.textContent).toBe("100%");
    expect(Number(lo.getAttribute("x"))).toBeLessThan(Number(hi.getAttribute("x")));
  });
  it("treemap as a heatmap: green up, red down, the sign kept, a tooltip on every tile", () => {
    const { container } = draw(BOARDS.heatmap);
    const tiles = [...container.querySelectorAll("rect.hb-treemap-tile")];
    expect(tiles).toHaveLength(3);
    const fills = tiles.map((t) => t.getAttribute("fill")!);
    expect(fills[0] + fills[2]).toContain("--hb-good");
    expect(fills.find((f) => f.includes("--hb-bad"))).toBeTruthy();
    expect(texts(container)).toEqual(expect.arrayContaining(["+1.8%", "−2.3%"]));
    expect(tiles.every((t) => (t.querySelector("title")?.textContent ?? "").length > 0)).toBe(true);
  });
});

describe("pointer", () => {
  it("a tap on a treemap tile opens that tile's detail", () => {
    const { container } = draw(BOARDS.heatmap);
    const svg = container.querySelector("svg.hb-chart-svg") as SVGSVGElement;
    const H = Number(svg.getAttribute("viewBox")!.split(" ")[3]);
    vi.spyOn(svg, "getBoundingClientRect").mockReturnValue({ left: 0, top: 0, right: 560, bottom: H, width: 560, height: H, x: 0, y: 0, toJSON: () => ({}) });
    const tile = container.querySelector("rect.hb-treemap-tile") as SVGRectElement;
    const x = Number(tile.getAttribute("x")) + Number(tile.getAttribute("width")) / 2;
    const y = Number(tile.getAttribute("y")) + Number(tile.getAttribute("height")) / 2;
    fireEvent.pointerDown(svg, { clientX: x, clientY: y });
    fireEvent.click(svg, { clientX: x, clientY: y });
    expect(container.querySelector(".hb-chart-detail")).not.toBeNull();
  });
  it("hovering a bubble shows its name and size", () => {
    const { container } = draw(BOARDS.bubble);
    const svg = container.querySelector("svg.hb-chart-svg") as SVGSVGElement;
    const H = Number(svg.getAttribute("viewBox")!.split(" ")[3]);
    vi.spyOn(svg, "getBoundingClientRect").mockReturnValue({ left: 0, top: 0, right: 560, bottom: H, width: 560, height: H, x: 0, y: 0, toJSON: () => ({}) });
    const c = [...container.querySelectorAll("circle.hb-bubble-dot")].find((e) => e.querySelector("title")!.textContent!.startsWith("Beta"))!;
    fireEvent.pointerMove(svg, { clientX: Number(c.getAttribute("cx")), clientY: Number(c.getAttribute("cy")), pointerType: "mouse" });
    const tip = container.querySelector(".hb-tip-on")!;
    expect(tip.textContent).toContain("Beta");
    expect(tip.textContent).toContain("100");
  });
});

describe("bubble details", () => {
  it("a tapped named bubble opens its own details", () => {
    const { container } = draw({ ...BOARDS.bubble, point_info: { Beta: [{ type: "text", text: "Biggest deal" }] } });
    const svg = container.querySelector("svg.hb-chart-svg") as SVGSVGElement;
    const H = Number(svg.getAttribute("viewBox")!.split(" ")[3]);
    vi.spyOn(svg, "getBoundingClientRect").mockReturnValue({ left: 0, top: 0, right: 560, bottom: H, width: 560, height: H, x: 0, y: 0, toJSON: () => ({}) });
    const tap = (name: string) => {
      const c = [...container.querySelectorAll("circle.hb-bubble-dot")].find((e) => e.querySelector("title")!.textContent!.startsWith(name))!;
      const at = { clientX: Number(c.getAttribute("cx")), clientY: Number(c.getAttribute("cy")) };
      fireEvent.pointerDown(svg, at);
      fireEvent.click(svg, at);
      return container.querySelector(".hb-chart-detail")!;
    };
    expect(tap("Beta").querySelector(".hb-chart-detail-info")!.textContent).toContain("Biggest deal");
    fireEvent.keyDown(container.querySelector(".hb-overlay-close")!, { key: "Escape" });
    expect(tap("Alpha").querySelector(".hb-chart-detail-info")).toBeNull();
  });
});

describe("bubble overlap", () => {
  const hoverAt = (raw: object, pick: (c: Element[]) => Element) => {
    const { container } = draw(raw);
    const svg = container.querySelector("svg.hb-chart-svg") as SVGSVGElement;
    const H = Number(svg.getAttribute("viewBox")!.split(" ")[3]);
    vi.spyOn(svg, "getBoundingClientRect").mockReturnValue({ left: 0, top: 0, right: 560, bottom: H, width: 560, height: H, x: 0, y: 0, toJSON: () => ({}) });
    const c = pick([...container.querySelectorAll("circle.hb-bubble-dot")]);
    fireEvent.pointerMove(svg, { clientX: Number(c.getAttribute("cx")), clientY: Number(c.getAttribute("cy")), pointerType: "mouse" });
    return { container, tip: container.querySelector(".hb-tip-on")!.textContent ?? "" };
  };
  const stacked = { kind: "bubble", x: [1, 1], labels: ["Big", "Small"],
    series: [{ name: "Margin", data: [10, 10] }, { name: "Revenue", data: [100, 5] }] };
  it("a small bubble sitting inside a big one is the one hovered at their shared centre", () => {
    const { tip } = hoverAt(stacked, (c) => c[0]);
    expect(tip).toContain("Small");
    expect(tip).not.toContain("Big");
  });
  it("the small bubble is drawn above the big one whatever the data order", () => {
    const { container } = hoverAt({ ...stacked, labels: ["Small", "Big"], series: [{ name: "Margin", data: [10, 10] }, { name: "Revenue", data: [5, 100] }] }, (c) => c[0]);
    const rs = [...container.querySelectorAll("circle.hb-bubble-dot")].map((c) => Number(c.getAttribute("r")));
    expect(rs[0]).toBeGreaterThan(rs[1]);
  });
  it("apart bubbles still pick the one under the pointer", () => {
    const { tip } = hoverAt(BOARDS.bubble as object, (c) => c.find((e) => e.querySelector("title")!.textContent!.startsWith("Gamma"))!);
    expect(tip).toContain("Gamma");
  });
});

describe("type size", () => {
  it("no text the new kinds draw is smaller than 11px", () => {
    const sizes = [...chartCss.matchAll(/font-size:\s*([\d.]+)px/g)].map((m) => Number(m[1]));
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(11);
    expect(chartCss).not.toMatch(/\.hb-(radar|bubble|pareto|control|box|gauge|funnel|treemap|bullet)[\w-]*\s*\{[^}]*max-width:\s*280px/);
  });
});
