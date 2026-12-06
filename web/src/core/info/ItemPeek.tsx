// Where an item's open details (its peek) are drawn when the item sits in a grid or a sideways strip, not in a list.
// The peek cannot sit inside the item (a tap inside would count as a tap on it) and cannot be a cell of the strip, so:
//   - an Up next strip or a tile grid draws its peeks once, in one place after the strip (StripPeeks), and each item
//     sends its peek there (a portal: the item keeps owning it, the board still opens one at a time);
//   - a card in a wall draws its peek right after itself, as a row of its own (ItemPeek alone).
// Either way the notch is moved under the item's right edge (where its ⓘ sits), measured from the item's position in
// the strip or wall, so a card scrolled sideways still gets its notch under it.
//   item spans x 300–420 on screen, the peek's row starts at x 20 → notch at 420 − 20 − 19 = 381px
import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";

/** The element after the strip that holds its open peek: null until it has mounted, undefined outside a strip. */
const PeekHost = createContext<HTMLElement | null | undefined>(undefined);

/** A strip (sideways row, or tile grid) and, after it, the one place its items' open details go. `has` says whether
 *  any item has details; a strip with none draws exactly what it drew before. */
export function StripPeeks({ has, children }: { has: boolean; children: ReactNode }) {
  const [host, setHost] = useState<HTMLElement | null>(null);
  // The provider stays whether or not an item has details, so the strip is never remounted when one gains them.
  return (
    <PeekHost.Provider value={host}>
      {children}
      {has && <div ref={setHost} className="hb-info-peeks" />}
    </PeekHost.Provider>
  );
}

/** The ⓘ's centre sits 19px inside the item's right edge (22px mark, 8px from the corner). */
const MARK_FROM_EDGE = 19;
const NOTCH_MARGIN = 14;

/** `peek` is what useInfo gave the item (null while shut); `item` is the item's element. */
export function ItemPeek({ peek, item }: { peek: ReactNode; item: RefObject<HTMLElement | null> }) {
  const host = useContext(PeekHost);
  const at = useRef<HTMLDivElement | null>(null);
  const open = peek != null;
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const wrap = at.current;
      const el = item.current;
      const row = wrap?.parentElement;
      if (!wrap || !el || !row) return;
      const a = el.getBoundingClientRect();
      const r = row.getBoundingClientRect();
      const x = Math.min(Math.max(a.right - r.left - MARK_FROM_EDGE, NOTCH_MARGIN), Math.max(r.width - NOTCH_MARGIN, NOTCH_MARGIN));
      wrap.style.setProperty("--hb-info-notch-at", `${Math.round(x)}px`);
    };
    place();
    // A strip scrolls sideways (any scroll, captured) and a board resizes: the item moves, so the notch follows.
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [open, item]);
  if (!open || host === null) return null;
  // A wrapper that draws no box of its own: only the variable it carries reaches the peek.
  const wrapped = <div ref={at} className="hb-info-peek-at">{peek}</div>;
  return host ? createPortal(wrapped, host) : wrapped;
}
