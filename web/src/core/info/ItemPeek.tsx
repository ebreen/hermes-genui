// Where an item's open details (its peek) are drawn when the item sits in a grid or a sideways strip, not in a list.
// The peek cannot sit inside the item (a tap inside would count as a tap on it), so:
//   - a sideways strip (Up next, a short photo strip), a kpis row or a calendar card draws its peeks once, in one place
//     after the strip (StripPeeks), and each item hands its peek there (the item keeps building it; the board still
//     opens one at a time, so the strip holds at most one);
//   - an item in a grid that wraps (a card wall, tiles, a photo grid, compact Up next) draws its peek right after
//     itself (ItemPeek alone, or StripPeeks with `inline`), and the grid's sheet makes it a full-width row after the
//     item's own row, so on a phone the details open under the item tapped, not rows further down. (Not kpis: placed
//     and Today rows are auto-fit grids, whose empty tracks stop collapsing under a full-width row. Compact Up next is
//     auto-fit too, and accepts that: with fewer cards than fit in a row, they are narrower while a peek is open.)
// No portal: Hermes gives plugins no react-dom. The strip draws the handed peek as its own child instead.
//   tap the 2nd card's ⓘ in Up next → its ItemPeek hands its peek to the strip → the strip draws it after the strip
//   tap the 3rd card's ⓘ → the 2nd hands nothing (cleared), the 3rd hands its own → a fresh peek in the same place
// The peek (InfoPeek.tsx) points its own notch at the ⓘ, wherever the ⓘ is in the strip or grid; nothing here measures.
// The wrapper draws no box (display: contents); the block sheets address the peek through it.
import {
  createContext, useCallback, useContext, useId, useLayoutEffect, useState, type ReactNode,
} from "react";

/** How an item inside a strip hands the strip its peek (null: it has none open); null outside a strip. */
type Hand = (owner: string, peek: ReactNode) => void;
const PeekHost = createContext<Hand | null>(null);

/** A strip (sideways row, kpis row, calendar card) and, after it, the one place its items' open details go. `has` says
 *  whether any item has details; a strip with none draws exactly what it drew before. `inline`: the items draw their
 *  own peeks after themselves (a grid that wraps), with no place after the strip. A strip that changes between the two
 *  (a photo strip that becomes a grid) keeps its items mounted: only the context's value changes.
 *    <StripPeeks has inline={grid}>{photos}</StripPeeks>  grid → each photo's details right after it */
export function StripPeeks({ has, inline = false, children }: { has: boolean; inline?: boolean; children: ReactNode }) {
  const [shown, setShown] = useState<{ owner: string; peek: ReactNode } | null>(null);
  // An item clears only its own peek, so one closing never takes away the one that just opened.
  const hand = useCallback<Hand>((owner, peek) => {
    setShown((cur) => (peek != null ? { owner, peek } : cur?.owner === owner ? null : cur));
  }, []);
  // The provider stays whether or not an item has details, so the strip is never remounted when one gains them.
  return (
    <PeekHost.Provider value={inline ? null : hand}>
      {children}
      {has && !inline && (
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
