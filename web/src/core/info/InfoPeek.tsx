// The inline peek: an item's details opened in place, under the item, as part of the board's own flow (direction C,
// for narrow boards, and for a wide board with no room for the panel). A labelled region in reading order with no
// focus trap: a notch pointing up at the item, then the head and the details, laid out compact (InfoContent.tsx).
// Nothing floats, so no host clips it; the page simply grows. It scrolls itself into view when it opens.
// Clicks inside are left to bubble (a link in the details must still reach the board's link opener, host/links.ts),
// so an item that acts on a tap draws its peek outside its own tappable element.
import { useEffect, useRef } from "react";
import type { Block } from "../../registry";
import { detailsLabel } from "./InfoMark";
import { InfoContent } from "./InfoContent";

export function InfoPeek({ title, meta, info, onClose }: {
  title: string; meta?: string; info: Block[]; onClose: () => void;
}) {
  const root = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const reduced = typeof window.matchMedia === "function"
      && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    root.current?.scrollIntoView?.({ block: "nearest", behavior: reduced ? "auto" : "smooth" });
  }, []);
  return (
    <section ref={root} className="hb-info-peek" role="region" aria-label={detailsLabel(title)}>
      <span className="hb-info-peek-notch" aria-hidden="true" />
      <InfoContent title={title} meta={meta} info={info} compact onClose={onClose} />
    </section>
  );
}
