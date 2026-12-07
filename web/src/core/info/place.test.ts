// Where the details panel sits beside its ⓘ, and how wide it is.
import { describe, expect, it } from "vitest";
import type { Block } from "../../registry";
import { panelWidth, placePanel, type Box } from "./place";

const box = (left: number, top: number, width: number, height: number): Box => ({ left, top, width, height });
const VIEW = box(0, 0, 1280, 2000);
const PANEL = { width: 340, height: 420 };

describe("placePanel", () => {
  it("puts the panel right of an ⓘ near the board's left edge", () => {
    const at = placePanel(box(40, 100, 22, 22), box(0, 0, 900, 1200), PANEL, VIEW);
    expect(at).toMatchObject({ side: "right", left: 40 + 22 + 8 });
  });

  it("puts it left of an ⓘ at the board's right edge", () => {
    const at = placePanel(box(860, 100, 22, 22), box(0, 0, 900, 1200), PANEL, VIEW);
    expect(at).toMatchObject({ side: "left", left: 860 - 8 - 340 });
  });

  it("puts it below an ⓘ with no room on either side, centred under it and kept inside the room", () => {
    const at = placePanel(box(290, 100, 22, 22), box(0, 0, 600, 1200), PANEL, VIEW);
    expect(at).toEqual({ side: "below", left: 301 - 170, top: 122 + 8 });
    // The window ends at 500px: centred under the ⓘ would cross it, so the panel slides back in, 8px clear of it.
    const edge = placePanel(box(340, 100, 22, 22), box(0, 0, 600, 1200), PANEL, box(0, 0, 500, 2000));
    expect(edge).toEqual({ side: "below", left: 500 - 8 - 340, top: 130 });
  });

  it("puts it above when the board ends under the ⓘ", () => {
    const at = placePanel(box(290, 1000, 22, 22), box(0, 0, 600, 1200), PANEL, VIEW);
    expect(at).toEqual({ side: "above", left: 131, top: 1000 - 8 - 420 });
  });

  it("finds no place on a board shorter than the panel", () => {
    expect(placePanel(box(40, 100, 22, 22), box(0, 0, 600, 300), PANEL, VIEW)).toBeNull();
  });

  it("keeps 8px clear of the board's edges where it is pushed back against them", () => {
    // An ⓘ at the board's foot: the panel slides up to 8px above the bottom edge, not flush with it.
    const foot = placePanel(box(40, 1170, 22, 22), box(0, 0, 900, 1200), PANEL, VIEW);
    expect(foot).toMatchObject({ side: "right", top: 1200 - 8 - 420 });
    // An ⓘ at the board's top: 8px under the top edge.
    expect(placePanel(box(40, 0, 22, 22), box(0, 0, 900, 1200), PANEL, VIEW)).toMatchObject({ side: "right", top: 8 });
    // An ⓘ so near the left edge that only the right side has room: still 8px from the right edge of the board.
    const right = placePanel(box(500, 100, 22, 22), box(0, 0, 900, 1200), PANEL, VIEW);
    expect(right!.left + 340).toBeLessThanOrEqual(900 - 8);
  });

  it("keeps 8px clear of the window's edges too", () => {
    const view = box(0, 0, 1280, 768);
    const at = placePanel(box(40, 700, 22, 22), box(0, -200, 900, 1400), PANEL, view);
    expect(at!.top + -200 + 420).toBe(768 - 8);  // the board starts at -200, so top is board-relative
  });

  it("finds no place on a board too narrow or too short for the panel and the margins either side", () => {
    // 340 + 2 × 8 = 356: a 355px board is wide enough for the panel alone, but not with its margins.
    expect(placePanel(box(40, 100, 22, 22), box(0, 0, 355, 1200), PANEL, VIEW)).toBeNull();
    expect(placePanel(box(40, 100, 22, 22), box(0, 0, 900, 435), PANEL, VIEW)).toBeNull();  // 420 + 16 = 436
    expect(placePanel(box(40, 100, 22, 22), box(0, 0, 900, 436), PANEL, VIEW)).not.toBeNull();
  });

  it("finds no place when the window shows too little of the board", () => {
    const view = box(0, 0, 1280, 400);
    expect(placePanel(box(40, 100, 22, 22), box(0, 0, 900, 1200), PANEL, view)).toBeNull();
  });

  it("answers relative to the board, wherever the board sits", () => {
    const at = placePanel(box(140, 250, 22, 22), box(100, 200, 900, 1200), PANEL, VIEW);
    expect(at).toMatchObject({ side: "right", left: 40 + 22 + 8 });
    expect(at!.top).toBeGreaterThanOrEqual(0);
  });

  it("slides along the ⓘ's side to stay in the window, not just the board", () => {
    // The board runs past the bottom of the window; the ⓘ is near the window's bottom edge.
    const at = placePanel(box(40, 700, 22, 22), box(0, -200, 900, 1400), PANEL, box(0, 0, 1280, 768));
    expect(at!.side).toBe("right");
    expect(at!.top + 420).toBeLessThanOrEqual(768 + 200);
    expect(at!.top).toBeGreaterThanOrEqual(200);
  });

  it("never leaves the board or the window, wherever the ⓘ sits", () => {
    const board = box(30, -150, 760, 1100);
    const view = box(0, 0, 1024, 768);
    const inside = { left: 30, top: 0, right: 790, bottom: 768 };
    for (let x = 30; x < 790; x += 37) {
      for (let y = -150; y < 950; y += 41) {
        const at = placePanel(box(x, y, 22, 22), board, PANEL, view, 12);
        if (!at) continue;
        const left = at.left + board.left;
        const top = at.top + board.top;
        expect(left).toBeGreaterThanOrEqual(inside.left);
        expect(top).toBeGreaterThanOrEqual(inside.top);
        expect(left + PANEL.width).toBeLessThanOrEqual(inside.right);
        expect(top + PANEL.height).toBeLessThanOrEqual(inside.bottom);
      }
    }
  });
});

describe("panelWidth", () => {
  const b = (x: object) => x as Block;
  it("is 340 for photos and words, 480 when a chart or a table is inside, even in a row or a section", () => {
    expect(panelWidth([b({ type: "text", text: "Hi" })])).toBe(340);
    expect(panelWidth([b({ type: "row", children: [b({ type: "chart" })] })])).toBe(480);
    const wideTable = b({ type: "table", columns: ["a", "b", "c"], rows: [["1", "2", "3"]] });
    expect(panelWidth([b({ type: "section", collapsed: false, children: [wideTable] })])).toBe(480);
    expect(panelWidth([b({ type: "images", images: [] }), wideTable])).toBe(480);
  });

  it("does not count the table drawn as facts, only another table beside it", () => {
    const facts = b({ type: "table", columns: ["", ""], rows: [["Entry", "Free"], ["Hours", "08:00–17:00"]] });
    const more = b({ type: "table", columns: ["", ""], rows: [["Bus", "₹40"]] });
    const captioned = b({ type: "table", caption: "Fees", columns: ["", ""], rows: [["Entry", "Free"]] });
    expect(panelWidth([b({ type: "images", images: [] }), b({ type: "text", text: "Hi" }), facts])).toBe(340);
    expect(panelWidth([facts, more])).toBe(480);
    expect(panelWidth([captioned])).toBe(480);
    expect(panelWidth([b({ type: "row", children: [facts] })])).toBe(480);
    const named = b({ type: "table", columns: ["Before", "After"], rows: [["₹40", "₹55"]] });
    expect(panelWidth([named])).toBe(480);  // header words keep it a table
  });
});
