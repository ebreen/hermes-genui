// One board's details: which item's details are open (one at a time on the whole board) and how wide the board is.
// Blocks (core/Blocks.tsx) puts one around every board it draws, so each board, the Expand view's fresh one
// included, starts with nothing open. Items reach it through useInfo (useInfo.tsx); it adds no DOM of its own (the
// board's one panel, BoardInfoPanel in InfoPanel.tsx, sits inside the board root, where Blocks places it).
//   a wide board: tap Kempty's ⓘ → open = {id: "timeline:0#groups.0.items.2", …, mode: "panel"}; no room for the
//   panel beside it → showPeek → mode "peek"; tap the ⓘ again → open = null
//   a narrow board: the same tap → mode "peek"; the board widens past 560px → mode "panel" (placed afresh)
//   Kempty open, tap Sahastradhara's ⓘ → open = Sahastradhara (Kempty closes)
//   a live update changes Kempty's details (or draws its ⓘ afresh) → open follows them (useInfo calls update)
//   a live update takes Kempty off the board (its ⓘ leaves the page), or its details away → open = null
import {
  createContext, useCallback, useContext, useLayoutEffect, useMemo, useState, type ReactNode, type RefObject,
} from "react";
import type { Block } from "../../registry";

/** At this board width and above, details open as a panel beside the ⓘ (InfoPanel.tsx); below it, inline under
 *  the item. */
export const INFO_WIDE_MIN = 560;

/** The details open on a board: whose (`id`), what they hold, the ⓘ they belong to, and how they show. */
export type OpenInfo = { id: string; info: Block[]; title: string; meta?: string; anchor: HTMLElement; mode: "panel" | "peek" };

export type InfoBoardValue = {
  /** The board is at least INFO_WIDE_MIN wide. A board not measured yet (width 0) counts as narrow. */
  wide: boolean;
  open: OpenInfo | null;
  /** Opens these details, closing any others; closes them when they are the ones open. */
  toggle(o: Omit<OpenInfo, "mode">): void;
  close(): void;
  /** Brings the open details up to date with their item (new details, title, time, ⓘ, or id) when they are the
   *  ones open (the same id, or the same ⓘ); nothing changes when they already match. */
  update(o: Omit<OpenInfo, "mode">): void;
  /** Shows the open details inline when they are the ones open (a panel that found no room falls back to this). */
  showPeek(id: string): void;
};

/** The board an item sits on, or null for a block drawn outside one (a bare component in a test). */
export const InfoBoardContext = createContext<InfoBoardValue | null>(null);

/** The board's measured width in px, for the panel alone: it places itself again whenever the width changes. (Items
 *  read `wide` from InfoBoardContext, so a resize redraws them only when it crosses 560px.) */
export const BoardWidth = createContext(0);

const NO_BOARD: InfoBoardValue = {
  wide: false, open: null, toggle: () => {}, close: () => {}, update: () => {}, showPeek: () => {},
};

/** The board's details state; outside a board, a board where nothing ever opens. */
export function useInfoBoard(): InfoBoardValue {
  return useContext(InfoBoardContext) ?? NO_BOARD;
}

/** Holds one board's open details. `boardRef` is the board's `.hb-blocks` root, measured for its width. */
export function InfoBoard({ boardRef, children }: { boardRef: RefObject<HTMLElement | null>; children: ReactNode }) {
  const width = useBoardWidth(boardRef);
  const wide = width >= INFO_WIDE_MIN;
  const [open, setOpen] = useState<OpenInfo | null>(null);
  // A wide board tries the panel first (the panel falls back to showPeek when it finds no room); a narrow one peeks.
  const toggle = useCallback((o: Omit<OpenInfo, "mode">) => {
    setOpen((cur) => (cur?.id === o.id ? null : { ...o, mode: wide ? "panel" : "peek" }));
  }, [wide]);
  const close = useCallback(() => setOpen(null), []);
  const update = useCallback((o: Omit<OpenInfo, "mode">) => {
    setOpen((cur) => (cur && (cur.id === o.id || cur.anchor === o.anchor) && !sameItem(cur, o)
      ? { ...o, mode: cur.mode } : cur));
  }, []);
  const showPeek = useCallback((id: string) => {
    setOpen((cur) => (cur && cur.id === id && cur.mode !== "peek" ? { ...cur, mode: "peek" } : cur));
  }, []);
  // The board crossed 560px with details open: open them again the new way (a panel is placed afresh), before the
  // board paints, so no panel is ever left where the old width put it.
  useLayoutEffect(() => {
    const mode = wide ? "panel" : "peek";
    setOpen((cur) => (cur && cur.mode !== mode ? { ...cur, mode } : cur));
  }, [wide]);
  // Open details keep the ⓘ they were opened from. When an update takes that ⓘ off the page (its item was replaced
  // or removed), they close rather than show what is no longer on the board. Checked after every draw of the board.
  useLayoutEffect(() => {
    setOpen((cur) => (cur && !cur.anchor.isConnected ? null : cur));
  });
  const value = useMemo(() => ({ wide, open, toggle, close, update, showPeek }),
    [wide, open, toggle, close, update, showPeek]);
  return (
    <InfoBoardContext.Provider value={value}>
      <BoardWidth.Provider value={width}>{children}</BoardWidth.Provider>
    </InfoBoardContext.Provider>
  );
}

/** Whether open details already show what their item says now. Details compare by content, so an item that
 *  builds its details afresh on every draw does not redraw the board each time. */
function sameItem(a: Omit<OpenInfo, "mode">, b: Omit<OpenInfo, "mode">): boolean {
  return a.id === b.id && a.anchor === b.anchor && a.title === b.title && a.meta === b.meta
    && (a.info === b.info || JSON.stringify(a.info) === JSON.stringify(b.info));
}

/** The board's width in whole px, measured before the first paint and again whenever it changes; 0 until then. */
function useBoardWidth(ref: RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setWidth(Math.round(el.getBoundingClientRect().width));
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const watcher = new ResizeObserver(measure);
    watcher.observe(el);
    return () => watcher.disconnect();
  }, [ref]);
  return width;
}
