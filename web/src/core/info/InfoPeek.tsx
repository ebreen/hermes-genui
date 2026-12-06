// The inline peek: an item's details opened in place, under the item, as part of the board's own flow (direction C,
// for narrow boards). A labelled region in reading order with no focus trap: a notch pointing up at the item, a head
// with the title, the item's time or place and a ✕, then the details drawn with the board's own drawing. Nothing
// floats, so no host clips it; the page simply grows. It scrolls itself into view when it opens.
// Clicks inside are left to bubble (a link in the details must still reach the board's link opener, host/links.ts),
// so an item that acts on a tap draws its peek outside its own tappable element.
import { useContext, useEffect, useRef } from "react";
import type { Block } from "../../registry";
import { DrawBlocks, InInfo } from "./context";
import { detailsLabel } from "./InfoMark";

export function InfoPeek({ title, meta, info, onClose }: {
  title: string; meta?: string; info: Block[]; onClose: () => void;
}) {
  const draw = useContext(DrawBlocks);
  const root = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const reduced = typeof window.matchMedia === "function"
      && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    root.current?.scrollIntoView?.({ block: "nearest", behavior: reduced ? "auto" : "smooth" });
  }, []);
  return (
    <section ref={root} className="hb-info-peek" role="region" aria-label={detailsLabel(title)}>
      <span className="hb-info-peek-notch" aria-hidden="true" />
      <div className="hb-info-peek-head">
        <div className="hb-info-peek-heading">
          <div className="hb-info-peek-title">{title}</div>
          {meta && <div className="hb-info-peek-meta">{meta}</div>}
        </div>
        <button type="button" className="hb-info-close" aria-label="Close details" onClick={onClose}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"
            strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
      {/* Task 10 lays these out (collage, facts, action row) through InfoContent. */}
      <div className="hb-info-peek-body">
        <InInfo.Provider value={true}>{draw ? draw(info) : null}</InInfo.Provider>
      </div>
    </section>
  );
}
