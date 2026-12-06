// Where an item's open details (its peek) are drawn when the item sits in a grid or a sideways strip, not in a list.
// The peek cannot sit inside the item (a tap inside would count as a tap on it) and cannot be a cell of the strip, so:
//   - an Up next strip or a tile grid draws its peeks once, in one place after the strip (StripPeeks), and each item
//     sends its peek there (a portal: the item keeps owning it, the board still opens one at a time);
//   - a card in a wall draws its peek right after itself, as a row of its own (ItemPeek alone).
// The peek (InfoPeek.tsx) points its own notch at the ⓘ, wherever the ⓘ is in the strip or wall; nothing here measures.
// The wrapper draws no box (display: contents); the block sheets address the peek through it.
import { createContext, useContext, useState, type ReactNode } from "react";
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

/** `peek` is what useInfo gave the item (null while shut). */
export function ItemPeek({ peek }: { peek: ReactNode }) {
  const host = useContext(PeekHost);
  if (peek == null || host === null) return null;
  const wrapped = <div className="hb-info-peek-at">{peek}</div>;
  return host ? createPortal(wrapped, host) : wrapped;
}
