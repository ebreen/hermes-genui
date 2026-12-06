// Where an item's open details (its peek) are drawn when the item sits in a grid or a sideways strip, not in a list.
// The peek cannot sit inside the item (a tap inside would count as a tap on it) and cannot be a cell of the strip, so:
//   - an Up next strip or a tile grid draws its peeks once, in one place after the strip (StripPeeks), and each item
//     hands its peek there (the item keeps building it; the board still opens one at a time, so the strip holds at
//     most one);
//   - a card in a wall draws its peek right after itself, as a row of its own (ItemPeek alone).
// No portal: Hermes gives plugins no react-dom. The strip draws the handed peek as its own child instead.
//   tap the 2nd tile's ⓘ → the tile's ItemPeek hands its peek to the strip → the strip draws it after the grid
//   tap the 3rd tile's ⓘ → the 2nd hands nothing (cleared), the 3rd hands its own → a fresh peek in the same place
// The peek (InfoPeek.tsx) points its own notch at the ⓘ, wherever the ⓘ is in the strip or wall; nothing here measures.
// The wrapper draws no box (display: contents); the block sheets address the peek through it.
import {
  createContext, useCallback, useContext, useId, useLayoutEffect, useState, type ReactNode,
} from "react";

/** How an item inside a strip hands the strip its peek (null: it has none open); null outside a strip. */
type Hand = (owner: string, peek: ReactNode) => void;
const PeekHost = createContext<Hand | null>(null);

/** A strip (sideways row, or tile grid) and, after it, the one place its items' open details go. `has` says whether
 *  any item has details; a strip with none draws exactly what it drew before. */
export function StripPeeks({ has, children }: { has: boolean; children: ReactNode }) {
  const [shown, setShown] = useState<{ owner: string; peek: ReactNode } | null>(null);
  // An item clears only its own peek, so one closing never takes away the one that just opened.
  const hand = useCallback<Hand>((owner, peek) => {
    setShown((cur) => (peek != null ? { owner, peek } : cur?.owner === owner ? null : cur));
  }, []);
  // The provider stays whether or not an item has details, so the strip is never remounted when one gains them.
  return (
    <PeekHost.Provider value={hand}>
      {children}
      {has && (
        <div className="hb-info-peeks">
          {shown && <div key={shown.owner} className="hb-info-peek-at">{shown.peek}</div>}
        </div>
      )}
    </PeekHost.Provider>
  );
}

/** `peek` is what useInfo gave the item (null while shut). */
export function ItemPeek({ peek }: { peek: ReactNode }) {
  const hand = useContext(PeekHost);
  const owner = useId();
  // In a strip: hand the peek over after every draw (a live update rebuilds it), and take it back on leaving.
  useLayoutEffect(() => { hand?.(owner, peek); });
  useLayoutEffect(() => () => hand?.(owner, null), [hand, owner]);
  if (peek == null || hand) return null;
  return <div className="hb-info-peek-at">{peek}</div>;
}
