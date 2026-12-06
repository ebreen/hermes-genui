// Every box that scrolls sideways says how it scrolls down, too. `overflow-x: auto` alone makes the browser treat
// overflow-y as auto as well, so a strip a pixel taller than its contents (the tab bar was, by its border) became a
// box that scrolls down by one pixel — and a swipe that started over it scrolled that pixel instead of the chat.
/// <reference types="vite/client" />
import { describe, expect, it } from "vitest";

// Every stylesheet the plugin ships, as text (vitest reads "?raw" imports as text).
const SHEETS = import.meta.glob("../**/*.css", { query: "?raw", import: "default", eager: true }) as Record<string, string>;

/** Each rule's selector and body, comments dropped (nested @media blocks are read rule by rule). */
function rules(css: string): { selector: string; body: string }[] {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, "");
  return [...plain.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selector: m[1].trim(), body: m[2] }));
}

describe("sideways strips", () => {
  it("say overflow-y wherever they say overflow-x: auto", () => {
    expect(Object.keys(SHEETS).length).toBeGreaterThan(20);
    const loose = Object.entries(SHEETS).flatMap(([path, css]) =>
      rules(css)
        .filter((r) => /overflow-x:\s*(auto|scroll)/.test(r.body) && !/overflow-y:/.test(r.body))
        .map((r) => `${path}: ${r.selector}`));
    expect(loose).toEqual([]);
  });

  it("let the page scroll past a chart on a touch screen", () => {
    const chart = SHEETS["../blocks/chart/chart.css"];
    const svg = rules(chart).find((r) => r.selector === ".hb-chart-svg");
    expect(svg?.body).toMatch(/touch-action:\s*pan-y/);
  });
});
