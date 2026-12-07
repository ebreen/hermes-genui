/// <reference types="vite/client" />
// The corner ⓘ clears the controls that share its corner. jsdom has no layout, so this pins the two things the
// placement rests on: (1) which blocks the host puts an Export button on (host/ExportChrome.tsx: charts and tables,
// every drawing of them) are exactly those the corner's rules name, and (2) the rules name them. The distances were
// checked in a browser with the real stylesheets (info.css).
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Blocks } from "../Blocks";
import { readBlocks } from "../readBlocks";

// info.css as text (vitest reads "?raw" imports as text; the glob form is the one src/styles/strips.test.ts uses).
const css = Object.values(import.meta.glob("./info.css", { query: "?raw", import: "default", eager: true }) as Record<string, string>)[0];

afterEach(cleanup);
const facts = [{ type: "text", text: "Open 9–5" }];
const drawn = (block: object, board?: "center" | "right") =>
  render(<Blocks blocks={readBlocks([{ ...block, info: facts }])} boardAlign={board} />).container;
const corner = (c: HTMLElement) => c.querySelector<HTMLElement>(".hb-info-corner")!;

/** The rules whose selector list or body holds `needle`. */
const ruleWith = (needle: string) => {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, "");
  return [...plain.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selector: m[1], body: m[2] }))
    .filter((r) => r.selector.includes(needle) || r.body.includes(needle));
};

const bars = { x: ["A", "B"], series: [{ name: "S", data: [1, 2] }] };
const EXPORTED: Record<string, object> = {
  "line chart": { type: "chart", kind: "line", title: "T", ...bars },
  "bar chart": { type: "chart", kind: "bar", title: "T", ...bars },
  "pie chart": { type: "chart", kind: "pie", title: "T", ...bars },
  "bar list": { type: "chart", kind: "hbar", title: "T", ...bars },
  "scatter chart": { type: "chart", kind: "scatter", title: "T", series: [{ points: [{ x: 1, y: 2 }, { x: 3, y: 4 }] }] },
  "waterfall chart": { type: "chart", kind: "waterfall", title: "T",
    series: [{ points: [{ label: "Revenue", value: 120, total: true }, { label: "Returns", value: -8 }] }] },
  "gauge": { type: "chart", kind: "gauge", title: "T", x: ["A"], series: [{ name: "S", data: [60] }] },
  "legacy table": { type: "table", caption: "T", columns: ["A", "B"], rows: [["1", "2"]] },
  "structured table": { type: "table", caption: "T", columns: [{ id: "a", label: "A" }], rows: [{ a: "1" }] },
  "table without a caption": { type: "table", columns: ["A", "B"], rows: [["1", "2"]] },
};

describe("the corner mark and the Export button", () => {
  for (const [name, block] of Object.entries(EXPORTED)) {
    it(`a ${name} with details of its own is a block the corner rules move left of Export`, () => {
      const c = corner(drawn(block));
      expect(c).toBeTruthy();
      expect(c.matches(":has(> :is(.hb-chart, .hb-table-card))")).toBe(true);
    });
  }

  it("puts a chart's or a table's mark at 76px (clear of Export wherever it sits), whichever way the first block is wrapped", () => {
    const first = ruleWith("--hb-info-end: 42px");
    expect(first).toHaveLength(1);
    // :where() adds no weight, so the 76px rule below wins for a plain first block and for one in a .hb-place box alike.
    expect(first[0].selector.trim()).toMatch(/^:where\(.*hb-slot:first-child, .*hb-slot:first-child > \.hb-place\) > \.hb-info-corner$/);
    const exported = ruleWith("--hb-info-end: 76px");
    expect(exported).toHaveLength(1);
    expect(exported[0].selector.trim()).toBe(".hb-info-corner:has(> :is(.hb-chart, .hb-table-card))");
    const rules = ruleWith("--hb-info-end: ").map((r) => r.body);
    expect(rules.findIndex((b) => b.includes("76px"))).toBeGreaterThan(rules.findIndex((b) => b.includes("42px")));
  });

  // A board that centres or right-aligns its blocks wraps the first one in a .hb-place box (core/Blocks.tsx), and
  // ExportChrome then measures that full-width box, so Export slides to 46-72px: the mark must be at 76px there too.
  const BLOCKS: Record<string, object> = {
    chart: { type: "chart", kind: "line", title: "T", ...bars },
    table: { type: "table", caption: "T", columns: ["A", "B"], rows: [["1", "2"]] },
  };
  it("the same cascade puts a first-block callout's mark at 42px, plain or placed (the control for the cases below)", () => {
    const style = document.createElement("style");
    style.textContent = css;
    document.head.appendChild(style);
    try {
      for (const board of [undefined, "center"] as const) {
        const c = drawn({ type: "callout", title: "T", text: "x" }, board);
        expect(getComputedStyle(corner(c)).getPropertyValue("--hb-info-end")).toBe("42px");
        cleanup();
      }
    } finally {
      style.remove();
    }
  });

  for (const align of ["center", "right"] as const) {
    for (const [name, block] of Object.entries(BLOCKS)) {
      it(`a first-block ${name} on a ${align}-aligned board sits in a .hb-place box and its mark is at 76px`, () => {
        const c = drawn(block, align);
        const wrapper = c.querySelector(".hb-blocks > .hb-slot:first-child > .hb-place > .hb-info-corner")!;
        expect(wrapper).toBeTruthy();
        // The same cascade the browser runs, as far as jsdom has one: the custom property the mark's `right` reads.
        const style = document.createElement("style");
        style.textContent = css;
        document.head.appendChild(style);
        try {
          expect(getComputedStyle(wrapper).getPropertyValue("--hb-info-end")).toBe("76px");
        } finally {
          style.remove();
        }
      });
    }
  }

  it("keeps a table's caption (and a pie's or bar list's lone title) clear of the mark; a caption-less table gets a strip", () => {
    const clear = ruleWith("padding-inline-end: calc(var(--hb-info-end) + 14px)").map((r) => r.selector).join(",");
    expect(clear).toContain(".hb-info-corner > .hb-table-card .hb-table-caption");
    expect(clear).toContain(".hb-info-corner > .hb-chart > .hb-chart-title");
    expect(ruleWith(".hb-table-card:not(:has(.hb-table-caption))")[0].body).toContain("padding-top");
  });
});

describe("a kpis row with details of its own", () => {
  it("has its corner mark in a strip above the tiles, not over the last tile's own mark", () => {
    const c = corner(drawn({ type: "kpis", items: [
      { label: "A", value: 1, info: facts }, { label: "B", value: 2, info: facts },
    ] }));
    expect(c.querySelectorAll(".hb-info-mark")).toHaveLength(3);
    expect(c.matches(":has(> .hb-kpis)")).toBe(true);
    const strip = ruleWith(".hb-info-corner:has(> .hb-kpis)").find((r) => r.body.includes("padding-top"))!;
    expect(strip.body).toMatch(/padding-top: 30px/);
  });
});
