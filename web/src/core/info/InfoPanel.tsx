// The anchored panel (direction A, for boards 560px or wider): an item's details float beside its ⓘ, over the
// board, with a notch pointing at the ⓘ. One per board: Blocks places BoardInfoPanel as the last child of the board
// root (.hb-blocks, position: relative), and the panel sits there in board coordinates (absolute, never fixed: a
// transformed ancestor would capture a fixed box, see blocks/chart/ChartDetail.tsx). It scrolls with the board.
// Placing it: it is drawn hidden first, measured, and placed by placePanel (place.ts) before the board paints, so it
// never flashes in the wrong place. With no room beside, below or above the ⓘ, the details open inline instead (the
// peek). It is placed again whenever the board's width changes.
//   900px board, Kempty's ⓘ at x 40 → a 340px panel right of the ⓘ;  the same board 200px tall → the inline peek
// A non-modal dialog named by its title: focus moves to the title when it opens and back to the ⓘ when it closes.
// It holds an overlay layer (core/overlays.ts) while it is up, so Esc closes it only when nothing sits over it (a
// photo opened large from it closes first). A press anywhere outside the panel and its ⓘ closes it.
import { useContext, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { BlockSlot } from "../blockState";
import { isTopLayer, popLayer, pushLayer } from "../overlays";
import { BoardWidth, InfoBoardContext, type OpenInfo } from "./InfoBoard";
import { InfoBody, InfoHead } from "./InfoParts";
import { panelWidth, placePanel, type Box, type Spot } from "./place";

/** The board's panel: the open details when they are open as a panel on a wide board, else nothing. */
export function BoardInfoPanel() {
  const board = useContext(InfoBoardContext);
  const boardWidth = useContext(BoardWidth);
  const open = board?.open;
  // Never placed against an ⓘ that has left the page (InfoBoard closes such details after this draw).
  if (!board?.wide || !open || open.mode !== "panel" || !open.anchor.isConnected) return null;
  return (
    <InfoPanel key={open.id} open={open} boardWidth={boardWidth} onClose={board.close} onNoRoom={board.showPeek} />
  );
}

/** The notch stays this far from the panel's corners, clear of the rounding. */
const NOTCH_INSET = 18;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const boxOf = ({ left, top, width, height }: DOMRect): Box => ({ left, top, width, height });

/** The slot of the block the details belong to, so blocks drawn in the panel keep the chain (core/blockState.ts)
 *  they have in the peek, which sits inside the item: "list:0#items.2" → "list:0";  "#items.0" → null */
function slotOf(id: string): string | null {
  const at = id.lastIndexOf("#");
  return at > 0 ? id.slice(0, at) : null;
}

function InfoPanel({ open, boardWidth, onClose, onNoRoom }: {
  open: OpenInfo; boardWidth: number; onClose: () => void; onNoRoom: (id: string) => void;
}) {
  const root = useRef<HTMLDivElement | null>(null);
  const title = useRef<HTMLDivElement | null>(null);
  const titleId = useId();
  // Where the panel sits, and where along its edge the notch points at the ⓘ; null while it is being measured.
  const [at, setAt] = useState<(Spot & { notch: number }) | null>(null);

  useLayoutEffect(() => {
    const panel = root.current;
    const board = panel?.parentElement;
    if (!panel || !board || !open.anchor.isConnected) return;
    const a = open.anchor.getBoundingClientRect();
    const b = board.getBoundingClientRect();
    const p = panel.getBoundingClientRect();
    const view = { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
    const spot = placePanel(boxOf(a), boxOf(b), { width: p.width, height: p.height }, view);
    if (!spot) {
      onNoRoom(open.id);
      return;
    }
    const sideways = spot.side === "right" || spot.side === "left";
    const notch = sideways ? a.top + a.height / 2 - b.top - spot.top : a.left + a.width / 2 - b.left - spot.left;
    setAt({ ...spot, notch: clamp(notch, NOTCH_INSET, (sideways ? p.height : p.width) - NOTCH_INSET) });
  }, [open, boardWidth, onNoRoom]);

  // Focus moves in once the panel shows (a hidden element takes no focus) …
  const shown = at !== null;
  useLayoutEffect(() => {
    if (shown) title.current?.focus({ preventScroll: true });
  }, [shown]);
  // … and back to the ⓘ when it closes, if it was still inside and the ⓘ is still on the page.
  useLayoutEffect(() => {
    const panel = root.current;
    const anchor = open.anchor;
    return () => {
      if (panel?.contains(document.activeElement) && anchor.isConnected) anchor.focus({ preventScroll: true });
    };
  }, [open.anchor]);

  useEffect(() => {
    const layer = pushLayer();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !isTopLayer(layer)) return;  // a photo opened over the panel closes first
      e.stopImmediatePropagation();  // one keypress steps down exactly one layer, never two
      onClose();
    };
    const onPress = (e: PointerEvent) => {
      if (!isTopLayer(layer)) return;  // a press in a layer over the panel belongs to that layer
      const target = e.target as Node | null;
      if (target && (root.current?.contains(target) || open.anchor.contains(target))) return;
      onClose();
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPress, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPress, true);
      popLayer(layer);
    };
  }, [onClose, open.anchor]);

  const style = {
    width: panelWidth(open.info),
    left: at?.left ?? 0,
    top: at?.top ?? 0,
    ...(at ? { "--hb-info-notch": `${at.notch}px` } : { visibility: "hidden" }),
  } as CSSProperties;
  return (
    <div ref={root} className="hb-info-panel" role="dialog" aria-modal="false" aria-labelledby={titleId}
      data-side={at?.side} style={style}>
      <span className="hb-info-panel-notch" aria-hidden="true" />
      <InfoHead title={open.title} meta={open.meta} onClose={onClose} titleId={titleId} titleRef={title} />
      <BlockSlot.Provider value={slotOf(open.id)}><InfoBody info={open.info} /></BlockSlot.Provider>
    </div>
  );
}
