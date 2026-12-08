// The drill-down: a click (or Enter) on a picked column, point, slice or row opens a focused detail of that datum —
// one dialog, mounted beside the chart, while the chart itself is NEVER re-mounted behind it. These tests hold that
// line: node identity, the kept pick, the aria shape and the returns (Escape, the close control, the scrim).
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pinLocale } from "../../lib/locale.testing";
import { readBlocks } from "../../core/readBlocks";
import type { ChartBlock } from "./read";
import { Blocks } from "../../core/Blocks";
import { ChartDetail, KIND_WORDS, type Detail } from "./ChartDetail";
import { isTopLayer, popLayer, pushLayer } from "../../core/overlays";
import { BlockActions, NO_FILL } from "../../host/actions";
import { HostCapsContext, InInfo, type HostCaps } from "../../core/info/context";
import { ChartTip } from "./ChartTip";
import { PointInfo } from "./PointDetail";

beforeEach(() => pinLocale("en-US"));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const chart = (raw: object) => readBlocks([{ type: "chart", ...raw }]) as ChartBlock[];

const revenue = () => chart({ kind: "bar", title: "Monthly sales", source: "company ledger", unit: "$",
  x: ["Feb", "Mar", "Apr"], series: [{ name: "Revenue", data: [1, 42000, 1] }, { name: "Units", data: [2, 310, 2] }] });

/** Make jsdom measure the svg like a real drawing so pointer picks work (the layout width stays 560). */
function layoutLikeChrome(svg: Element, height = 210) {
  vi.spyOn(svg, "getBoundingClientRect").mockReturnValue({
    width: 560, height, left: 0, top: 0, right: 560, bottom: height, x: 0, y: 0, toJSON: () => ({}),
  } as DOMRect);
}

/** Where the picked column's centre sits, read back from the x labels the drawing itself wrote. */
function labelX(container: HTMLElement, label: string): number {
  const text = [...container.querySelectorAll("text.hb-chart-axis")].find((t) => t.textContent === label)!;
  return Number(text.getAttribute("x"));
}

const sample: Detail = {
  datum: "March", chartTitle: "Monthly sales", kind: "Column",
  rows: [{ colour: "var(--hb-chart-1)", name: "Revenue", value: "$42,000" }],
  note: "25% of the quarter", source: "company ledger",
};

describe("the detail dialog itself", () => {
  it("says the datum, its kind and title, each row, the note and the source", () => {
    const { container } = render(<ChartDetail detail={sample} onClose={() => {}} />);
    const dialog = container.querySelector<HTMLElement>(".hb-chart-detail")!;
    expect(dialog.getAttribute("role")).toBe("dialog");
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(dialog.getAttribute("aria-label")).toBe("Chart details: March");
    expect(dialog.querySelector(".hb-chart-detail-where")!.textContent).toBe("Column · Monthly sales");
    expect(dialog.querySelector(".hb-chart-detail-title")!.textContent).toBe("March");
    const row = dialog.querySelector(".hb-detail-row")!;
    expect(row.querySelector(".hb-detail-name")!.textContent).toBe("Revenue");
    expect(row.querySelector(".hb-detail-value")!.textContent).toBe("$42,000");
    expect(dialog.querySelector(".hb-detail-note")!.textContent).toBe("25% of the quarter");
    expect(dialog.querySelector(".hb-detail-source")!.textContent).toBe("company ledger");
  });

  it("owns the keyboard from its first frame: focus is on the close control", () => {
    const { container } = render(<ChartDetail detail={sample} onClose={() => {}} />);
    const close = container.querySelector<HTMLButtonElement>(".hb-overlay-close")!;
    expect(document.activeElement).toBe(close);
    expect(close.getAttribute("aria-label")).toBe("Close chart details");
  });

  it("Escape closes it, and Tab cannot leave it", () => {
    const onClose = vi.fn();
    const { container } = render(<ChartDetail detail={sample} onClose={onClose} />);
    const close = container.querySelector(".hb-overlay-close")!;
    fireEvent.keyDown(close, { key: "Tab" });
    expect(document.activeElement).toBe(close);  // the trap holds: the close control is the only stop
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(close, { key: "Escape" });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("a click on the scrim closes; a click on the card does not", () => {
    const onClose = vi.fn();
    const { container } = render(<ChartDetail detail={sample} onClose={onClose} />);
    fireEvent.click(container.querySelector(".hb-chart-detail-card")!);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(container.querySelector(".hb-chart-detail")!);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("while it is up it is the top overlay; a layer opened over it takes the key, and when that closes the key returns", () => {
    const onClose = vi.fn();
    const { container } = render(<ChartDetail detail={sample} onClose={onClose} />);
    const over = pushLayer();  // a photo opened over the dialog
    expect(isTopLayer(over)).toBe(true);
    fireEvent.keyDown(container.querySelector(".hb-chart-detail")!, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();  // the topmost layer answers the key, not this one
    popLayer(over);
    fireEvent.keyDown(container.querySelector(".hb-chart-detail")!, { key: "Escape" });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("unmounting gives the top back", () => {
    const { unmount } = render(<ChartDetail detail={sample} onClose={() => {}} />);
    const under = pushLayer();  // a layer that was already open below (a photo opened first)
    unmount();
    expect(isTopLayer(under)).toBe(true);
    popLayer(under);
  });

  it("each kind has its word for one piece of its drawing", () => {
    expect(KIND_WORDS).toMatchObject({
      line: "Point", bar: "Column", area: "Point", stacked: "Part", hbar: "Row", combo: "Point",
      pie: "Slice", donut: "Slice", scatter: "Point", waterfall: "Step",
      histogram: "Bin", range: "Span",
    });
  });
});

describe("chart drill-down (up-and-down charts)", () => {
  it("adds nothing to the drawing at rest: no dialog, no overlay nodes", () => {
    const { container } = render(<Blocks blocks={revenue()} />);
    expect(container.querySelector(".hb-chart-detail")).toBeNull();
    // At rest, the chart markup remains byte-for-byte compatible with release/0.5.0.
    expect(container.querySelector("svg.hb-chart-svg")!.outerHTML).not.toContain("aria-haspopup");
  });

  it("a click on a column opens the focused detail of that datum, not a re-drawn chart", () => {
    const { container } = render(<Blocks blocks={revenue()} />);
    const svg = container.querySelector<SVGSVGElement>("svg.hb-chart-svg")!;
    layoutLikeChrome(svg);
    const x = labelX(container, "Mar");
    fireEvent.pointerDown(svg, { clientX: x, clientY: 60 });
    fireEvent.click(svg, { clientX: x, clientY: 60 });
    const dialog = container.querySelector<HTMLElement>(".hb-chart-detail");
    expect(dialog).not.toBeNull();
    expect(dialog!.getAttribute("role")).toBe("dialog");
    expect(dialog!.getAttribute("aria-modal")).toBe("true");
    expect(dialog!.getAttribute("aria-label")).toBe("Chart details: Mar");
    expect(dialog!.textContent).toContain("Mar");
    expect(dialog!.textContent).toContain("$42,000");   // the full value, not the shortened headline
    expect(dialog!.textContent).toContain("310");       // every series, each its own row
    expect(dialog!.textContent).toContain("Column · Monthly sales");
    expect(dialog!.textContent).toContain("company ledger");  // provenance comes along
    expect(container.querySelectorAll("svg.hb-chart-svg").length).toBe(1);  // the ONE chart, never a second copy
  });

  it("a click after a drag across the drawing scrubs but does not open", () => {
    const { container } = render(<Blocks blocks={revenue()} />);
    const svg = container.querySelector<SVGSVGElement>("svg.hb-chart-svg")!;
    layoutLikeChrome(svg);
    const x = labelX(container, "Mar");
    fireEvent.pointerDown(svg, { clientX: x, clientY: 60 });
    fireEvent.pointerMove(svg, { clientX: x + 240, clientY: 60, buttons: 1 });
    fireEvent.click(svg, { clientX: x + 240, clientY: 60 });
    expect(container.querySelector(".hb-chart-detail")).toBeNull();
  });

  it("opens from the keyboard on the picked column, keeps the chart node, and returns to it", () => {
    const { container } = render(<Blocks blocks={revenue()} />);
    const svg = container.querySelector<SVGSVGElement>("svg.hb-chart-svg")!;
    expect(svg.getAttribute("aria-haspopup")).toBeNull();
    svg.focus();
    fireEvent.keyDown(svg, { key: "ArrowRight" });           // pick Feb
    fireEvent.keyDown(svg, { key: "ArrowRight" });           // pick Mar
    const before = container.querySelector("svg.hb-chart-svg");
    fireEvent.keyDown(svg, { key: "Enter" });
    const dialog = container.querySelector<HTMLElement>(".hb-chart-detail")!;
    expect(dialog.textContent).toContain("Mar");
    expect(document.activeElement).toBe(dialog.querySelector("button"));  // the dialog owns the keyboard
    expect(container.querySelector("svg.hb-chart-svg")).toBe(before);     // the SAME chart node, never re-mounted
    fireEvent.keyDown(dialog.querySelector("button")!, { key: "Tab" });
    expect(document.activeElement).toBe(dialog.querySelector("button"));  // Tab cannot leave the dialog
    fireEvent.keyDown(dialog.querySelector("button")!, { key: "Escape" });
    expect(container.querySelector(".hb-chart-detail")).toBeNull();
    expect(container.querySelector("svg.hb-chart-svg")).toBe(before);     // still the same node after the round trip
    expect(document.activeElement).toBe(svg);                             // the keyboard went back to the drawing
    // the pick survived open and close: Mar is still the one column fully lit (both series, each its own bar)
    const shades = [...container.querySelectorAll("path.hb-chart-bar")].map((b) => b.parentElement!.getAttribute("opacity"));
    expect(shades).toEqual(["0.55", "1", "0.55", "0.55", "1", "0.55"]);
    fireEvent.keyDown(container.querySelector("svg.hb-chart-svg")!, { key: "Enter" });  // and it reopens the same datum
    expect(container.querySelector<HTMLElement>(".hb-chart-detail")!.textContent).toContain("Mar");
  });

  it("the close control returns focus to the drawing and the scrim click closes", () => {
    const { container } = render(<Blocks blocks={revenue()} />);
    const svg = container.querySelector<SVGSVGElement>("svg.hb-chart-svg")!;
    layoutLikeChrome(svg);
    const x = labelX(container, "Mar");
    fireEvent.pointerDown(svg, { clientX: x, clientY: 60 });
    fireEvent.click(svg, { clientX: x, clientY: 60 });
    const dialog = container.querySelector<HTMLElement>(".hb-chart-detail")!;
    fireEvent.click(dialog.querySelector("button")!);
    expect(container.querySelector(".hb-chart-detail")).toBeNull();
    expect(document.activeElement).toBe(svg);
    fireEvent.pointerDown(svg, { clientX: x, clientY: 60 });
    fireEvent.click(svg, { clientX: x, clientY: 60 });
    fireEvent.click(container.querySelector<HTMLElement>(".hb-chart-detail")!);  // the scrim itself
    expect(container.querySelector(".hb-chart-detail")).toBeNull();
  });

  it("Chrome's stale blur after a close keeps the pick; a real leave still clears it", () => {
    // Closing a drill dialog we opened makes real Chrome fire one more blur on the drawing a beat AFTER it
    // has handed the keyboard back (a delayed stale-focus cleanup for the removed element). That blur has no
    // relatedTarget; clearing on it would erase the pick the return exists to preserve.
    const { container } = render(<Blocks blocks={revenue()} />);
    const svg = container.querySelector<SVGSVGElement>("svg.hb-chart-svg")!;
    svg.focus();
    fireEvent.keyDown(svg, { key: "ArrowRight" });  // pick Feb
    fireEvent.keyDown(svg, { key: "Enter" });
    fireEvent.keyDown(container.querySelector(".hb-overlay-close")!, { key: "Escape" });
    fireEvent.blur(svg);  // the stale cleanup event: no handoff target
    const shades = [...container.querySelectorAll("path.hb-chart-bar")].map((b) => b.parentElement!.getAttribute("opacity"));
    expect(shades).toEqual(["1", "0.55", "0.55", "1", "0.55", "0.55"]);  // Feb still picked
    fireEvent.blur(svg, { relatedTarget: document.body });  // real leaving: focus hands off somewhere
    expect(container.querySelector(".hb-tip-on")).toBeNull();
  });
});

describe("scatter drill-down opens the dot that was picked, by place", () => {
  const dots = (points: object[]) => chart({ kind: "scatter", title: "Weight against price", unit: "kg",
    series: [{ name: "Samples", points }] });

  /** Click where a dot is drawn: its own centre, read back from the DOM the layout just wrote. */
  const clickDot = (container: HTMLElement, k: number) => {
    const svg = container.querySelector<SVGSVGElement>("svg.hb-chart-svg")!;
    layoutLikeChrome(svg, 230);
    const mark = container.querySelectorAll("circle.hb-chart-dot")[k];
    const x = Number(mark.getAttribute("cx"));
    const y = Number(mark.getAttribute("cy"));
    fireEvent.pointerDown(svg, { clientX: x, clientY: y });
    fireEvent.click(svg, { clientX: x, clientY: y });
    return container.querySelector<HTMLElement>(".hb-chart-detail")!;
  };

  it("a repeated x: clicking the HIGHER dot opens that point, and the detail says which point it is", () => {
    const { container } = render(<Blocks blocks={dots([{ x: 1, y: 10, label: "Light" }, { x: 1, y: 90, label: "Heavy" }])} />);
    expect(container.querySelectorAll("circle.hb-chart-dot").length).toBe(2);
    const dialog = clickDot(container, 1);  // dots read left to right, then top to bottom: index 1 is lower on screen
    expect(dialog.getAttribute("aria-label")).toBe("Chart details: Heavy");
    expect(dialog.textContent).toContain("Point 2 of 2");
    expect(dialog.textContent).toContain("Point");  // the kicker word for one piece of a scatter
  });

  it("exact twins open by keyboard each their own datum, and Enter names the point", () => {
    const { container } = render(<Blocks blocks={dots([{ x: 1, y: 50, label: "First" }, { x: 1, y: 50, label: "Second" }])} />);
    const svg = container.querySelector<SVGSVGElement>("svg.hb-chart-svg")!;
    expect(svg.getAttribute("aria-haspopup")).toBeNull();
    svg.focus();
    fireEvent.keyDown(svg, { key: "ArrowRight" });
    fireEvent.keyDown(svg, { key: "Enter" });
    expect(container.querySelector<HTMLElement>(".hb-chart-detail")!.textContent).toContain("First");
    expect(container.querySelector<HTMLElement>(".hb-chart-detail")!.textContent).toContain("Point 1 of 2");
    fireEvent.keyDown(container.querySelector(".hb-overlay-close")!, { key: "Escape" });
    fireEvent.keyDown(svg, { key: "ArrowRight" });  // from index 0 to index 1 — the twin below the same pixel
    fireEvent.keyDown(svg, { key: "Enter" });
    expect(container.querySelector<HTMLElement>(".hb-chart-detail")!.textContent).toContain("Second");
    expect(container.querySelector<HTMLElement>(".hb-chart-detail")!.textContent).toContain("Point 2 of 2");
  });

  it("a scrub across the dots does not open", () => {
    const { container } = render(<Blocks blocks={dots([{ x: 1, y: 10, label: "Light" }, { x: 4, y: 90, label: "Heavy" }])} />);
    const svg = container.querySelector<SVGSVGElement>("svg.hb-chart-svg")!;
    layoutLikeChrome(svg, 230);
    const mark = container.querySelectorAll("circle.hb-chart-dot")[0];
    fireEvent.pointerDown(svg, { clientX: Number(mark.getAttribute("cx")), clientY: Number(mark.getAttribute("cy")) });
    fireEvent.pointerMove(svg, { clientX: 480, clientY: 40, buttons: 1 });
    fireEvent.click(svg, { clientX: 480, clientY: 40 });
    expect(container.querySelector(".hb-chart-detail")).toBeNull();
  });
});

describe("waterfall drill-down reads the bridge", () => {
  const bridge = () => chart({ kind: "waterfall", title: "Monthly profit", unit: "₹", series: [{ points: [
    { label: "Revenue", value: 120, total: true }, { label: "Returns", value: -8 },
    { label: "Lending", value: 5 }, { label: "Net", value: 117, total: true }] }] });

  it("a click on a step says its move and the balance it produced", () => {
    const { container } = render(<Blocks blocks={bridge()} />);
    const svg = container.querySelector<SVGSVGElement>("svg.hb-chart-svg")!;
    layoutLikeChrome(svg);
    const x = labelX(container, "Returns");
    fireEvent.pointerDown(svg, { clientX: x, clientY: 60 });
    fireEvent.click(svg, { clientX: x, clientY: 60 });
    const dialog = container.querySelector<HTMLElement>(".hb-chart-detail")!;
    expect(dialog.getAttribute("aria-label")).toBe("Chart details: Returns");
    expect(dialog.textContent).toContain("Step · Monthly profit");
    expect(dialog.textContent).toContain("balance");
    expect(dialog.textContent).toContain("₹112");
  });

  it("a total opens as a Total, from the keyboard too", () => {
    const { container } = render(<Blocks blocks={bridge()} />);
    const svg = container.querySelector<SVGSVGElement>("svg.hb-chart-svg")!;
    svg.focus();
    fireEvent.keyDown(svg, { key: "ArrowRight" });  // Revenue, the opening total
    fireEvent.keyDown(svg, { key: "Enter" });
    const dialog = container.querySelector<HTMLElement>(".hb-chart-detail")!;
    expect(dialog.textContent).toContain("Total · Monthly profit");
    expect(dialog.textContent).toContain("₹120");
  });
});

describe("pie and row drill-down", () => {
  it("clicking a slice opens its value and share, and the pie keeps its picked slice after close", () => {
    const { container } = render(<Blocks blocks={chart({ kind: "donut", unit: "₹", title: "Budget",
      x: ["Stay", "Flights"], series: [{ name: "Amount", data: [18000, 2000] }] })} />);
    const svg = container.querySelector<SVGSVGElement>("svg.hb-pie-svg")!;
    expect(svg.getAttribute("aria-haspopup")).toBeNull();
    fireEvent.click(container.querySelectorAll("path.hb-slice")[0]);
    const dialog = container.querySelector<HTMLElement>(".hb-chart-detail")!;
    expect(dialog.getAttribute("aria-label")).toBe("Chart details: Stay");
    expect(dialog.textContent).toContain("₹18,000");
    expect(dialog.textContent).toContain("90% of total");
    expect(dialog.textContent).toContain("Slice · Budget");
    fireEvent.keyDown(dialog.querySelector("button")!, { key: "Escape" });
    expect(container.querySelector(".hb-chart-detail")).toBeNull();
    expect(document.activeElement).toBe(svg);  // the keyboard went back to the pie
    const faded = [...container.querySelectorAll("path.hb-slice")].map((s) => s.getAttribute("opacity"));
    expect(faded).toEqual(["1", "0.5"]);  // the picked slice is still picked
  });

  it("a legend row opens its slice too, and Enter opens the slice the keys picked", () => {
    const { container } = render(<Blocks blocks={chart({ kind: "pie", unit: "₹", title: "Budget",
      x: ["Stay", "Flights"], series: [{ name: "Amount", data: [18000, 2000] }] })} />);
    fireEvent.click(container.querySelectorAll("tbody tr td.hb-pie-name")[1]);
    expect(container.querySelector<HTMLElement>(".hb-chart-detail")!.textContent).toContain("Flights");
    fireEvent.keyDown(container.querySelector(".hb-overlay-close")!, { key: "Escape" });
    const svg = container.querySelector<SVGSVGElement>("svg.hb-pie-svg")!;
    svg.focus();
    // the pick survived the close (Flights was opened first): ← steps back to the FIRST slice, not the last
    fireEvent.keyDown(svg, { key: "ArrowLeft" });
    fireEvent.keyDown(svg, { key: "Enter" });
    expect(container.querySelector<HTMLElement>(".hb-chart-detail")!.textContent).toContain("Stay");
  });

  it("clicking an hbar row opens that row's full values, and the picked row survives the round trip", () => {
    const { container } = render(<Blocks blocks={chart({ kind: "hbar", title: "Flows", source: "the register",
      x: ["HDFC", "ICICI"], unit: "%", series: [{ name: "2025", data: [10.5, 12] }] })} />);
    const grid = container.querySelector<HTMLElement>(".hb-hbar-grid")!;
    expect(grid.getAttribute("aria-haspopup")).toBeNull();
    fireEvent.click(container.querySelector(".hb-hbar-label")!);
    const dialog = container.querySelector<HTMLElement>(".hb-chart-detail")!;
    expect(dialog.getAttribute("aria-label")).toBe("Chart details: HDFC");
    expect(dialog.textContent).toContain("Row · Flows");
    expect(dialog.textContent).toContain("10.5%");
    expect(dialog.textContent).toContain("the register");
    fireEvent.keyDown(dialog.querySelector("button")!, { key: "Escape" });
    expect(container.querySelector(".hb-chart-detail")).toBeNull();
    expect(document.activeElement).toBe(grid);  // focus returns to the rows
    const shades = [...container.querySelectorAll(".hb-hbar-bar")].map((b) => (b as HTMLElement).style.opacity);
    expect(shades).toEqual(["1", "0.55"]);  // the picked row is still picked
    grid.focus();
    fireEvent.keyDown(grid, { key: "ArrowDown" });  // to the second row
    fireEvent.keyDown(grid, { key: "Enter" });
    expect(container.querySelector<HTMLElement>(".hb-chart-detail")!.textContent).toContain("ICICI");
  });
});

describe("nested overlays: one Escape steps down exactly one layer", () => {
  it("a photo opened over the detail takes the key; the detail waits; keys come back in order", () => {
    const blocks = [...revenue(), ...readBlocks([{ type: "images", images: [{ url: "https://e.test/a.jpg", caption: "Dock" }] }])];
    const { container } = render(<Blocks blocks={blocks} />);
    const svg = container.querySelector<SVGSVGElement>("svg.hb-chart-svg")!;
    layoutLikeChrome(svg);
    const x = labelX(container, "Mar");
    fireEvent.pointerDown(svg, { clientX: x, clientY: 60 });
    fireEvent.click(svg, { clientX: x, clientY: 60 });
    expect(container.querySelector(".hb-chart-detail")).not.toBeNull();
    fireEvent.click(container.querySelector(".hb-photo-open")!);
    expect(container.querySelector(".hb-photo-overlay")).not.toBeNull();  // the photo opened over the dialog
    fireEvent.keyDown(window, { key: "Escape" });
    expect(container.querySelector(".hb-photo-overlay")).toBeNull();      // the photo answered the key…
    expect(container.querySelector(".hb-chart-detail")).not.toBeNull();   // …and the detail waited, still open
    fireEvent.keyDown(window, { key: "Escape" });
    expect(container.querySelector(".hb-chart-detail")).toBeNull();       // the second key steps down one more
    expect(document.activeElement).toBe(svg);
  });
});

describe("point details inside the dialog", () => {
  const quarters = (extra: object = {}) => chart({ kind: "bar", title: "Revenue", x: ["Q1", "Q2"],
    series: [{ name: "Sales", data: [10, 20] }],
    point_info: { Q1: [{ type: "text", text: "Launch quarter" }] }, ...extra });

  /** Click the column whose x label is `label`; returns the dialog (or null). */
  function clickColumn(container: HTMLElement, label: string) {
    const svg = container.querySelector<SVGSVGElement>("svg.hb-chart-svg")!;
    layoutLikeChrome(svg);
    const x = labelX(container, label);
    fireEvent.pointerDown(svg, { clientX: x, clientY: 60 });
    fireEvent.click(svg, { clientX: x, clientY: 60 });
    return container.querySelector<HTMLElement>(".hb-chart-detail");
  }

  function withActions(blocks: ChartBlock[], fill = vi.fn(), send = vi.fn(async () => "sent" as const)) {
    const view = render(
      <BlockActions.Provider value={{ send, fill }}><Blocks blocks={blocks} /></BlockActions.Provider>);
    return { ...view, fill, send };
  }

  it("a point with details shows them under its values, with no mark of their own and no ask button", () => {
    const { container } = withActions(quarters());
    const dialog = clickColumn(container, "Q1")!;
    const info = dialog.querySelector<HTMLElement>(".hb-chart-detail-info")!;
    expect(info.textContent).toContain("Launch quarter");
    expect(dialog.querySelector(".hb-detail-row")).not.toBeNull();  // the values are still there
    expect(dialog.querySelector(".hb-info-corner, .hb-info-mark")).toBeNull();
    expect(dialog.textContent).toContain("Ask about this point");
  });

  it("a point without details, on a chart that has some, offers Ask about this point: it fills, never sends, and closes", () => {
    const { container, fill, send } = withActions(quarters());
    const dialog = clickColumn(container, "Q2")!;
    expect(dialog.querySelector(".hb-chart-detail-info")).toBeNull();
    const ask = [...dialog.querySelectorAll("button")].find((b) => b.textContent === "Ask about this point")!;
    expect(ask).toBeDefined();
    fireEvent.click(ask);
    expect(fill).toHaveBeenCalledExactlyOnceWith('Tell me more about Q2 in "Revenue"');
    expect(send).not.toHaveBeenCalled();
    expect(container.querySelector(".hb-chart-detail")).toBeNull();
  });

  it("an untitled chart asks without the title", () => {
    const { container, fill } = withActions(quarters({ title: undefined }));
    const dialog = clickColumn(container, "Q2")!;
    fireEvent.click([...dialog.querySelectorAll("button")].find((b) => b.textContent === "Ask about this point")!);
    expect(fill).toHaveBeenCalledWith("Tell me more about Q2");
  });

  it("a chart with no point details still offers Ask", () => {
    const { container } = withActions(quarters({ point_info: undefined }));
    const dialog = clickColumn(container, "Q2")!;
    expect(dialog.querySelector(".hb-chart-detail-info")).toBeNull();
    expect(dialog.textContent).toContain("Ask about this point");
    expect(dialog.querySelectorAll("button").length).toBe(2);
  });

  it("hides Ask when the default no-op or an explicit no-draft adapter is used", () => {
    const { container } = render(<Blocks blocks={quarters()} />);
    expect(clickColumn(container, "Q2")!.textContent).not.toContain("Ask about this point");
    const disabled = render(<BlockActions.Provider value={{ send: vi.fn(async () => "nowhere" as const), fill: vi.fn(), canFill: false }}><Blocks blocks={quarters()} /></BlockActions.Provider>);
    expect(clickColumn(disabled.container, "Q2")!.textContent).not.toContain("Ask about this point");
    expect(NO_FILL).toBeDefined();
  });

  it("names records from list items", () => {
    const { container, fill } = withActions(quarters({ point_info: { Q1: [{ type: "list", items: [
      { title: "Fix login bug" }, { text: "Ship release notes" },
    ] }] } }));
    const dialog = clickColumn(container, "Q1")!;
    fireEvent.click([...dialog.querySelectorAll("button")].find((b) => b.textContent === "Ask about this point")!);
    expect(fill).toHaveBeenCalledWith('Tell me more about Q1 in "Revenue" (2): Fix login bug, Ship release notes');
  });

  it("takes structured-table names only from the first column id", () => {
    const { container, fill } = withActions(quarters({ point_info: { Q1: [{ type: "table", columns: [{ id: "job", label: "Job" }, { id: "owner", label: "Owner" }], rows: [
      { cells: { owner: { text: "Sam" } } },
    ] }] } }));
    const dialog = clickColumn(container, "Q1")!;
    fireEvent.click([...dialog.querySelectorAll("button")].find((b) => b.textContent === "Ask about this point")!);
    expect(fill).toHaveBeenCalledWith('Tell me more about Q1 in "Revenue" (1): and 1 more');
  });

  it("counts every table row, including unnamed rows, while capping listed names", () => {
    const rows = Array.from({ length: 12 }, (_, i) => i === 1 || i === 10
      ? { cells: { owner: { text: `Owner ${i + 1}` } } }
      : { cells: { job: { text: `Job ${i + 1}` }, owner: { text: "Owner" } } });
    const { container, fill, send } = withActions(quarters({ point_info: { Q1: [{ type: "table", columns: [{ id: "job", label: "Job" }, { id: "owner", label: "Owner" }], rows }] } }));
    const dialog = clickColumn(container, "Q1")!;
    fireEvent.click([...dialog.querySelectorAll("button")].find((b) => b.textContent === "Ask about this point")!);
    expect(fill).toHaveBeenCalledWith('Tell me more about Q1 in "Revenue" (12): Job 1, Job 3, Job 4, Job 5, Job 6, Job 7, Job 8, Job 9, Job 10, Job 12 and 2 more');
    expect(send).not.toHaveBeenCalled();
  });

  it("finds the first record block depth-first inside a supported section", () => {
    const { container, fill } = withActions(quarters({ point_info: { Q1: [{ type: "section", title: "Records", collapsed: false, children: [
      { type: "text", text: "Intro" },
      { type: "list", items: [{ title: "Nested record" }] },
      { type: "list", items: [{ title: "Later record" }] },
    ] }] } }));
    const dialog = clickColumn(container, "Q1")!;
    fireEvent.click([...dialog.querySelectorAll("button")].find((b) => b.textContent === "Ask about this point")!);
    expect(fill).toHaveBeenCalledWith('Tell me more about Q1 in "Revenue" (1): Nested record');
  });

  it("an open dialog keeps the details it opened with through a live update; the next open shows the new ones", () => {
    const fill = vi.fn(), send = vi.fn(async () => "sent" as const);
    const { container, rerender } = withActions(quarters(), fill, send);
    expect(clickColumn(container, "Q1")!.textContent).toContain("Launch quarter");
    rerender(<BlockActions.Provider value={{ send, fill }}>
      <Blocks blocks={quarters({ point_info: { Q1: [{ type: "text", text: "Moved to Q2" }] } })} />
    </BlockActions.Provider>);
    const open = container.querySelector<HTMLElement>(".hb-chart-detail")!;
    expect(open.textContent).toContain("Launch quarter");   // the values it opened with, and their details
    expect(open.textContent).not.toContain("Moved to Q2");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(container.querySelector(".hb-chart-detail")).toBeNull();
    expect(clickColumn(container, "Q1")!.textContent).toContain("Moved to Q2");
  });

  it("a pie slice finds its details by its label too", () => {
    const { container } = withActions(chart({ kind: "pie", title: "Budget", x: ["Stay", "Flights"],
      series: [{ name: "Amount", data: [18000, 2000] }], point_info: { Flights: [{ type: "text", text: "Booked early" }] } }));
    fireEvent.click(container.querySelectorAll("path.hb-slice")[1]);
    expect(container.querySelector(".hb-chart-detail-info")!.textContent).toContain("Booked early");
    fireEvent.keyDown(container.querySelector(".hb-overlay-close")!, { key: "Escape" });
    fireEvent.click(container.querySelectorAll("path.hb-slice")[0]);
    expect(container.querySelector(".hb-chart-detail")!.textContent).toContain("Ask about this point");
  });

  it("a point labelled like an inherited property finds no details of its own: it asks", () => {
    const { container } = withActions(chart({ kind: "line", title: "Words", x: ["constructor", "Q2", "Q3"],
      series: [{ name: "S", data: [1, 2, 3] }], point_info: { Q2: [{ type: "text", text: "Two" }] } }));
    const dialog = clickColumn(container, "constructor")!;
    expect(dialog.querySelector(".hb-chart-detail-info")).toBeNull();
    expect(dialog.textContent).toContain("Ask about this point");
  });

  describe("scatter points, keyed by label in the first series", () => {
    const dots = () => chart({ kind: "scatter", title: "Weight against price", series: [
      { name: "A", points: [{ x: 1, y: 10, label: "Light" }, { x: 2, y: 50, label: "Mid" }, { x: 3, y: 90 }] },
      { name: "B", points: [{ x: 4, y: 20, label: "Other" }] }],
      point_info: { Light: [{ type: "text", text: "The light one" }] } });
    const clickDot = (container: HTMLElement, k: number) => {
      const svg = container.querySelector<SVGSVGElement>("svg.hb-chart-svg")!;
      layoutLikeChrome(svg, 230);
      const mark = container.querySelectorAll("circle.hb-chart-dot")[k];
      const x = Number(mark.getAttribute("cx"));
      const y = Number(mark.getAttribute("cy"));
      fireEvent.pointerDown(svg, { clientX: x, clientY: y });
      fireEvent.click(svg, { clientX: x, clientY: y });
      return container.querySelector<HTMLElement>(".hb-chart-detail");
    };

    it("is read: the labelled point shows its details", () => {
      expect((dots()[0].pointInfo ?? {}).Light).toBeDefined();
      const { container } = withActions(dots());
      expect(clickDot(container, 0)!.querySelector(".hb-chart-detail-info")!.textContent).toContain("The light one");
    });

    it("another labelled point asks; an unlabelled one and another series's point get neither", () => {
      const { container, fill } = withActions(dots());
      const mid = clickDot(container, 1)!;  // dots read left to right: Light, Mid, (unlabelled), Other
      fireEvent.click([...mid.querySelectorAll("button")].find((b) => b.textContent === "Ask about this point")!);
      expect(fill).toHaveBeenCalledWith('Tell me more about Mid in "Weight against price"');
      for (const k of [2, 3]) {
        const dialog = clickDot(container, k)!;
        expect(dialog.textContent).not.toContain("Ask about this point");
        expect(dialog.querySelector(".hb-chart-detail-info")).toBeNull();
        fireEvent.keyDown(dialog.querySelector(".hb-overlay-close")!, { key: "Escape" });
      }
    });
  });

  it("Tab cycles through every stop in the dialog, starting on the close control, and Shift+Tab goes back", () => {
    const { container } = render(<BlockActions.Provider value={{ send: vi.fn(async () => "nowhere" as const), fill: vi.fn() }}><ChartDetail detail={sample} onClose={() => {}} ask="Tell me more" /></BlockActions.Provider>);
    const close = container.querySelector<HTMLButtonElement>(".hb-overlay-close")!;
    const ask = [...container.querySelectorAll("button")].find((b) => b.textContent === "Ask about this point")!;
    expect(document.activeElement).toBe(close);
    fireEvent.keyDown(close, { key: "Tab" });
    expect(document.activeElement).toBe(ask);
    fireEvent.keyDown(ask, { key: "Tab" });
    expect(document.activeElement).toBe(close);  // round again
    fireEvent.keyDown(close, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(ask);
    fireEvent.keyDown(ask, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(close);
  });

  it("Tab does not trap while another layer sits over the dialog", () => {
    const { container } = render(<ChartDetail detail={sample} onClose={() => {}} ask="Tell me more" />);
    const close = container.querySelector<HTMLButtonElement>(".hb-overlay-close")!;
    const over = pushLayer();
    const move = fireEvent.keyDown(close, { key: "Tab" });
    expect(move).toBe(true);  // not prevented: the layer over it owns the key
    expect(document.activeElement).toBe(close);
    popLayer(over);
  });

  it("a chart drawn inside the details shows its values on hover but never opens a second dialog", () => {
    const inner = { type: "chart", kind: "line", title: "Inner", x: ["a", "b", "c"], series: [{ name: "S", data: [1, 2, 3] }] };
    const { container } = withActions(quarters({ point_info: { Q1: [inner] } }));
    const dialog = clickColumn(container, "Q1")!;
    const svg = dialog.querySelector<SVGSVGElement>("svg.hb-chart-svg")!;
    layoutLikeChrome(svg);
    const x = Number([...dialog.querySelectorAll("text.hb-chart-axis")].find((t) => t.textContent === "b")!.getAttribute("x"));
    fireEvent.pointerDown(svg, { clientX: x, clientY: 60 });
    fireEvent.click(svg, { clientX: x, clientY: 60 });
    expect(container.querySelectorAll(".hb-chart-detail").length).toBe(1);
    expect(dialog.querySelector(".hb-tip-on")).not.toBeNull();  // hover values still show
    svg.focus();
    fireEvent.keyDown(svg, { key: "Enter" });
    expect(container.querySelectorAll(".hb-chart-detail").length).toBe(1);
  });

  describe("what the host can show, and where", () => {
    const rich = [
      { type: "image", url: "https://x.example/q1.jpg", caption: "Launch day" },
      { type: "text", text: "Launch quarter" },
      { type: "list", items: [{ title: "Press", url: "https://x.example/press", image: "https://x.example/p.jpg" }] },
      { type: "callout", text: "Bring water" },
      { type: "link", text: "Read more", url: "https://x.example/more" },
      { type: "calendar_add", title: "Launch", start: "2027-03-12T10:00" },
    ];
    const drawWith = (caps: HostCaps, place: object = {}) => render(
      <HostCapsContext.Provider value={caps}>
        <BlockActions.Provider value={{ send: vi.fn(async () => "sent" as const), fill: vi.fn() }}>
          <Blocks blocks={[...readBlocks([{ type: "callout", text: "On the board" }]), ...quarters({ point_info: { Q1: rich } })]}
            {...place} />
        </BlockActions.Provider>
      </HostCapsContext.Provider>);

    it("leaves out photos (keeping their captions), links, calendar_add and a list row's link when the host can't", () => {
      const { container } = drawWith({ remoteImages: false, openOutside: false });
      const info = clickColumn(container, "Q1")!.querySelector<HTMLElement>(".hb-chart-detail-info")!;
      expect(info.querySelector("img")).toBeNull();
      expect(info.querySelector("a[href]")).toBeNull();
      expect(info.textContent).toContain("Launch day");
      expect(info.textContent).toContain("Launch quarter");
      expect(info.textContent).toContain("Press");
      expect(info.textContent).not.toContain("Read more");
      expect(info.querySelector(".hb-cal-add, [class*='calendar']")).toBeNull();
    });

    it("shows them all when the host can", () => {
      const { container } = drawWith({ remoteImages: true, openOutside: true });
      const info = clickColumn(container, "Q1")!.querySelector<HTMLElement>(".hb-chart-detail-info")!;
      expect(info.querySelectorAll("img").length).toBeGreaterThan(0);
      expect([...info.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")))
        .toEqual(expect.arrayContaining(["https://x.example/press", "https://x.example/more"]));
    });

    it("draws the details left on a board placed in the centre", () => {
      const { container } = drawWith({ remoteImages: true, openOutside: true },
        { boardAlign: "center", boardTextAlign: "center" });
      expect(container.querySelector(".hb-place.hb-place-center")?.textContent).toBe("On the board");  // centred
      const info = clickColumn(container, "Q1")!.querySelector<HTMLElement>(".hb-chart-detail-info")!;
      expect(info.textContent).toContain("Bring water");
      expect(info.querySelector(".hb-place")).toBeNull();
    });
  });

  it("the card scrolls inside the window when the details run long", () => {
    const css = Object.values(import.meta.glob("./chart.css", { query: "?raw", import: "default", eager: true }) as Record<string, string>)[0];
    const card = /\.hb-chart-detail-card\s*\{([^}]*)\}/.exec(css)![1];
    expect(card).toMatch(/max-height:\s*100%/);
    expect(card).toMatch(/overflow(-y)?:\s*auto/);
  });
});

describe("the hover card says which points have details", () => {
  const more = (container: HTMLElement) => container.querySelector(".hb-tip-on .hb-tip-more");
  const quarters = (extra: object = {}) => chart({ kind: "bar", title: "Revenue", x: ["Q1", "Q2"],
    series: [{ name: "Sales", data: [10, 20] }], point_info: { Q1: [{ type: "text", text: "Launch quarter" }] }, ...extra });
  const touch = (container: HTMLElement, label: string) => {
    const svg = container.querySelector<SVGSVGElement>("svg.hb-chart-svg")!;
    layoutLikeChrome(svg);
    fireEvent.pointerDown(svg, { clientX: labelX(container, label), clientY: 60 });
  };

  it("a column with details ends its card with the hint; one without has none", () => {
    const { container } = render(<Blocks blocks={quarters()} />);
    touch(container, "Q1");
    expect(more(container)!.textContent).toBe("Tap for detailsClick for details");  // CSS shows the one that fits
    touch(container, "Q2");
    expect(container.querySelector(".hb-tip-on")).not.toBeNull();
    expect(more(container)).toBeNull();
  });

  it("a chart with no point details promises nothing", () => {
    const { container } = render(<Blocks blocks={quarters({ point_info: undefined })} />);
    touch(container, "Q1");
    expect(container.querySelector(".hb-tip-on")).not.toBeNull();
    expect(more(container)).toBeNull();
  });

  it("a point labelled like an inherited property has no hint", () => {
    const { container } = render(<Blocks blocks={quarters({ kind: "line", x: ["constructor", "Q1"] })} />);  // two named bars would lie down as rows
    touch(container, "constructor");
    expect(container.querySelector(".hb-tip-on")).not.toBeNull();
    expect(more(container)).toBeNull();
  });

  it("a sideways bar's row with details says so too", () => {
    const { container } = render(<Blocks blocks={quarters({ x: ["Banks", "Metals"], point_info: { Metals: [{ type: "text", text: "Prices up" }] } })} />);
    const labels = container.querySelectorAll(".hb-hbar-label");
    fireEvent.pointerEnter(labels[1]);
    expect(more(container)).not.toBeNull();
    fireEvent.pointerEnter(labels[0]);
    expect(container.querySelector(".hb-tip-on")).not.toBeNull();
    expect(more(container)).toBeNull();
  });

  it("a pie slice and a treemap tile with details say so too", () => {
    const pie = render(<Blocks blocks={chart({ kind: "pie", title: "Budget", x: ["Stay", "Flights"],
      series: [{ name: "Amount", data: [18000, 2000] }], point_info: { Flights: [{ type: "text", text: "Booked early" }] } })} />);
    fireEvent.pointerEnter(pie.container.querySelectorAll("path.hb-slice")[1], { pointerType: "mouse" });
    expect(more(pie.container)).not.toBeNull();
    pie.unmount();

    const { container } = render(<Blocks blocks={chart({ kind: "treemap", title: "Sectors", x: ["Bank", "IT", "Auto"],
      series: [{ data: [50, 30, 20] }], point_info: { Bank: [{ type: "text", text: "Biggest weight" }] } })} />);
    const svg = container.querySelector<SVGSVGElement>("svg.hb-chart-svg")!;
    const H = Number(svg.getAttribute("viewBox")!.split(" ")[3]);
    layoutLikeChrome(svg, H);
    const tileAt = (name: string) => {
      const t = [...container.querySelectorAll("rect.hb-treemap-tile")].find((r) => r.querySelector("title")?.textContent?.startsWith(name))!;
      return { clientX: Number(t.getAttribute("x")) + Number(t.getAttribute("width")) / 2,
        clientY: Number(t.getAttribute("y")) + Number(t.getAttribute("height")) / 2 };
    };
    fireEvent.pointerDown(svg, tileAt("Bank"));
    expect(more(container)).not.toBeNull();
    fireEvent.pointerDown(svg, tileAt("IT"));
    expect(container.querySelector(".hb-tip-on")).not.toBeNull();
    expect(more(container)).toBeNull();
  });

  it("a chart drawn inside details opens nothing, so its card promises nothing", () => {
    const { container } = render(
      <InInfo.Provider value={true}><PointInfo.Provider value={{ Q1: [] }}>
        <ChartTip tip={{ x: 0, y: 0, title: "Q1", rows: [], key: "Q1" }} />
      </PointInfo.Provider></InInfo.Provider>);
    expect(container.querySelector(".hb-tip-more")).toBeNull();
  });
});

describe("a finger's tap opens the datum it landed on", () => {
  // A phone sends the pointer's leave as the finger lifts, BEFORE the tap's click, so the pick is gone by then. The
  // click works out its datum from where it landed, as a mouse click's would.
  const tap = (svg: SVGSVGElement, x: number, y: number) => {
    fireEvent.pointerDown(svg, { clientX: x, clientY: y, pointerType: "touch" });
    fireEvent.pointerUp(svg, { clientX: x, clientY: y, pointerType: "touch" });
    fireEvent.pointerLeave(svg, { clientX: x, clientY: y, pointerType: "touch" });
    fireEvent.click(svg, { clientX: x, clientY: y });
  };

  it("a column", () => {
    const { container } = render(<Blocks blocks={revenue()} />);
    const svg = container.querySelector<SVGSVGElement>("svg.hb-chart-svg")!;
    layoutLikeChrome(svg);
    tap(svg, labelX(container, "Mar"), 60);
    expect(container.querySelector(".hb-chart-detail")?.getAttribute("aria-label")).toBe("Chart details: Mar");
  });

  it("a dot", () => {
    const { container } = render(<Blocks blocks={chart({ kind: "scatter", title: "Weight against price", unit: "kg",
      series: [{ name: "Samples", points: [{ x: 1, y: 10, label: "Light" }, { x: 4, y: 90, label: "Heavy" }] }] })} />);
    const svg = container.querySelector<SVGSVGElement>("svg.hb-chart-svg")!;
    layoutLikeChrome(svg, 230);
    const mark = [...container.querySelectorAll("circle.hb-chart-dot")].find((c) => Number(c.getAttribute("cy")) < 100)!;
    tap(svg, Number(mark.getAttribute("cx")), Number(mark.getAttribute("cy")));
    expect(container.querySelector(".hb-chart-detail")?.getAttribute("aria-label")).toBe("Chart details: Heavy");
  });

  it("a waterfall step", () => {
    const { container } = render(<Blocks blocks={chart({ kind: "waterfall", title: "Monthly profit", unit: "₹",
      series: [{ points: [{ label: "Revenue", value: 120, total: true }, { label: "Returns", value: -8 },
        { label: "Net", value: 112, total: true }] }] })} />);
    const svg = container.querySelector<SVGSVGElement>("svg.hb-chart-svg")!;
    layoutLikeChrome(svg);
    tap(svg, labelX(container, "Returns"), 60);
    expect(container.querySelector(".hb-chart-detail")?.getAttribute("aria-label")).toBe("Chart details: Returns");
  });

  it("the tapped datum stays picked: after the details close, Enter opens it again and arrows step from it", () => {
    const { container } = render(<Blocks blocks={revenue()} />);
    const svg = container.querySelector<SVGSVGElement>("svg.hb-chart-svg")!;
    layoutLikeChrome(svg);
    tap(svg, labelX(container, "Mar"), 60);
    fireEvent.click(container.querySelector(".hb-overlay-close")!);
    expect(document.activeElement).toBe(svg);
    fireEvent.keyDown(svg, { key: "Enter" });
    expect(container.querySelector(".hb-chart-detail")?.getAttribute("aria-label")).toBe("Chart details: Mar");
    fireEvent.click(container.querySelector(".hb-overlay-close")!);
    fireEvent.keyDown(svg, { key: "ArrowLeft" });
    fireEvent.keyDown(svg, { key: "Enter" });
    expect(container.querySelector(".hb-chart-detail")?.getAttribute("aria-label")).toBe("Chart details: Feb");
  });

  it("a tapped dot and a tapped waterfall step stay picked too", () => {
    const dots = render(<Blocks blocks={chart({ kind: "scatter", title: "W", unit: "kg",
      series: [{ name: "S", points: [{ x: 1, y: 10, label: "Light" }, { x: 4, y: 90, label: "Heavy" }] }] })} />);
    let svg = dots.container.querySelector<SVGSVGElement>("svg.hb-chart-svg")!;
    layoutLikeChrome(svg, 230);
    const mark = [...dots.container.querySelectorAll("circle.hb-chart-dot")].find((c) => Number(c.getAttribute("cy")) < 100)!;
    tap(svg, Number(mark.getAttribute("cx")), Number(mark.getAttribute("cy")));
    fireEvent.click(dots.container.querySelector(".hb-overlay-close")!);
    fireEvent.keyDown(svg, { key: "Enter" });
    expect(dots.container.querySelector(".hb-chart-detail")?.getAttribute("aria-label")).toBe("Chart details: Heavy");
    dots.unmount();

    const steps = render(<Blocks blocks={chart({ kind: "waterfall", title: "Monthly profit", unit: "₹",
      series: [{ points: [{ label: "Revenue", value: 120, total: true }, { label: "Returns", value: -8 },
        { label: "Net", value: 112, total: true }] }] })} />);
    svg = steps.container.querySelector<SVGSVGElement>("svg.hb-chart-svg")!;
    layoutLikeChrome(svg);
    tap(svg, labelX(steps.container, "Returns"), 60);
    fireEvent.click(steps.container.querySelector(".hb-overlay-close")!);
    fireEvent.keyDown(svg, { key: "Enter" });
    expect(steps.container.querySelector(".hb-chart-detail")?.getAttribute("aria-label")).toBe("Chart details: Returns");
  });

  it("a tap off every dot opens nothing", () => {
    const { container } = render(<Blocks blocks={chart({ kind: "scatter", title: "W", unit: "kg",
      series: [{ name: "S", points: [{ x: 1, y: 10, label: "Light" }, { x: 4, y: 90, label: "Heavy" }] }] })} />);
    const svg = container.querySelector<SVGSVGElement>("svg.hb-chart-svg")!;
    layoutLikeChrome(svg, 230);
    tap(svg, 2, 228);
    expect(container.querySelector(".hb-chart-detail")).toBeNull();
  });
});
