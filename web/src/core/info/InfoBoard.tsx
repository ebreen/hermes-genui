// One board's details: which item's details are open (one at a time on the whole board) and how wide the board is.
// Blocks (core/Blocks.tsx) puts one around every board it draws, so each board, the Expand view's fresh one
// included, starts with nothing open. Items reach it through useInfo (useInfo.tsx); it adds no DOM of its own.
//   tap Kempty's ⓘ → open = {id: "timeline:0#groups.0.items.2", …, mode: "peek"}; tap it again → open = null
//   Kempty open, tap Sahastradhara's ⓘ → open = Sahastradhara (Kempty closes)
import {
  createContext, useCallback, useContext, useLayoutEffect, useMemo, useState, type ReactNode, type RefObject,
} from "react";
import type { Block } from "../../registry";

/** At this board width and above, details open as a panel beside the ⓘ (Task 9); below it, inline under the item. */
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
  /** Shows the open details inline when they are the ones open (a panel that found no room falls back to this). */
  showPeek(id: string): void;
};

/** The board an item sits on, or null for a block drawn outside one (a bare component in a test). */
export const InfoBoardContext = createContext<InfoBoardValue | null>(null);

const NO_BOARD: InfoBoardValue = { wide: false, open: null, toggle: () => {}, close: () => {}, showPeek: () => {} };

/** The board's details state; outside a board, a board where nothing ever opens. */
export function useInfoBoard(): InfoBoardValue {
  return useContext(InfoBoardContext) ?? NO_BOARD;
}

/** Holds one board's open details. `boardRef` is the board's `.hb-blocks` root, measured for its width. */
export function InfoBoard({ boardRef, children }: { boardRef: RefObject<HTMLElement | null>; children: ReactNode }) {
  const width = useBoardWidth(boardRef);
  const [open, setOpen] = useState<OpenInfo | null>(null);
  const toggle = useCallback((o: Omit<OpenInfo, "mode">) => {
    // Task 9 tries the panel first on a wide board; until then every open is a peek.
    setOpen((cur) => (cur?.id === o.id ? null : { ...o, mode: "peek" }));
  }, []);
  const close = useCallback(() => setOpen(null), []);
  const showPeek = useCallback((id: string) => {
    setOpen((cur) => (cur && cur.id === id && cur.mode !== "peek" ? { ...cur, mode: "peek" } : cur));
  }, []);
  const wide = width >= INFO_WIDE_MIN;
  const value = useMemo(() => ({ wide, open, toggle, close, showPeek }), [wide, open, toggle, close, showPeek]);
  return <InfoBoardContext.Provider value={value}>{children}</InfoBoardContext.Provider>;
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
