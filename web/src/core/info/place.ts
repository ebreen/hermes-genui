// Where the details panel sits on a wide board (direction A of mockups/popover-ux-2026-12-06.html): beside its ⓘ,
// right of it, else left, else below, else above, wholly inside both the board and the window, at least 8px from
// their edges. When no side has
// room the panel does not open as a panel at all: the details open inline under their item instead (InfoPanel).
//   a 900×1200 board, an ⓘ at x 40, a 340×420 panel → {side: "right", left: 70, top: 87}
//   the same ⓘ at x 860 → {side: "left", left: 512, …};  a 600×300 board → null (the panel is taller than it)
//   an ⓘ at the board's foot, a 420px panel on a 1200px board → bottom edge at 1192 (8px clear), not 1200
import type { Block } from "../../registry";
import { isFacts } from "./arrange";

export type Box = { left: number; top: number; width: number; height: number };
export type Side = "right" | "left" | "below" | "above";
export type Spot = { left: number; top: number; side: Side };

/** How far the panel's top sits above the middle of its ⓘ when it opens to a side: the title row lines up with the
 *  ⓘ (then the edges push it along when they must). */
const TITLE_Y = 24;

/** How far the panel keeps from the edges of the board and the window. */
export const INSET = 8;

/** v held between lo and hi (lo wins when they cross). */
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/**
 * The panel's place beside `anchor` (the ⓘ), relative to the board's top-left corner, or null when no side has
 * room. `anchor`, `board` and `view` (the window) are boxes in one coordinate space (the page's own, from
 * getBoundingClientRect). A side fits only when the whole panel lies inside the board and the view at once, `inset`
 * clear of their edges (a board too small for the panel and two insets has no room: null); along the side the panel
 * slides (clamped) to stay inside. `gap` is the space between the ⓘ and the panel.
 */
export function placePanel(anchor: Box, board: Box, panel: { width: number; height: number }, view: Box,
  gap = 8, inset = INSET): Spot | null {
  // The room: the part of the board the window shows, less the inset all round.
  const x0 = Math.max(board.left, view.left) + inset;
  const y0 = Math.max(board.top, view.top) + inset;
  const x1 = Math.min(board.left + board.width, view.left + view.width) - inset;
  const y1 = Math.min(board.top + board.height, view.top + view.height) - inset;
  const { width: w, height: h } = panel;
  const cx = anchor.left + anchor.width / 2;
  const cy = anchor.top + anchor.height / 2;
  const fits = (left: number, top: number) => left >= x0 && top >= y0 && left + w <= x1 && top + h <= y1;
  const tryAt = (side: Side, left: number, top: number): Spot | null =>
    fits(left, top) ? { side, left: left - board.left, top: top - board.top } : null;

  const sideTop = clamp(cy - TITLE_Y, y0, y1 - h);
  const acrossLeft = clamp(cx - w / 2, x0, x1 - w);
  return tryAt("right", anchor.left + anchor.width + gap, sideTop)
    ?? tryAt("left", anchor.left - gap - w, sideTop)
    ?? tryAt("below", acrossLeft, anchor.top + anchor.height + gap)
    ?? tryAt("above", acrossLeft, anchor.top - gap - h);
}

/** Wide enough for what the details hold: 480px when a chart or a table is among them (also inside a row or a
 *  section), else 340px. The table drawn as a facts list (isFacts, arrange.ts) reads fine at 340px and is not counted.
 *  [text, images] → 340;  [row [chart, text]] → 480;  [images, text, table 2×2, link] (facts) → 340 */
export function panelWidth(info: Block[]): 340 | 480 {
  const facts = info.find(isFacts);
  const wide = (b: Block): boolean => b.type === "chart" || (b.type === "table" && b !== facts)
    || ((b.type === "row" || b.type === "section") && b.children.some(wide));
  return info.some(wide) ? 480 : 340;
}
