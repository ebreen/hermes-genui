// What every way of showing details shares (the inline peek, InfoPeek.tsx, and the anchored panel, InfoPanel.tsx):
// a head with the title, the item's time or place and a ✕, and a body that draws the details with the board's own
// drawing, each block inside it knowing it sits in details (so none shows a ⓘ of its own).
import { useContext, type Ref } from "react";
import type { Block } from "../../registry";
import { DrawBlocks, InInfo } from "./context";

/** The title (and the item's time or place under it) and the ✕. The panel names itself after the title (`titleId`)
 *  and moves focus to it when it opens (`titleRef`, which also makes it focusable by script only). */
export function InfoHead({ title, meta, onClose, titleId, titleRef }: {
  title: string; meta?: string; onClose: () => void; titleId?: string; titleRef?: Ref<HTMLDivElement>;
}) {
  return (
    <div className="hb-info-head">
      <div className="hb-info-heading">
        <div className="hb-info-title" id={titleId} ref={titleRef} {...(titleRef ? { tabIndex: -1 } : {})}>{title}</div>
        {meta && <div className="hb-info-meta">{meta}</div>}
      </div>
      <button type="button" className="hb-info-close" aria-label="Close details" onClick={onClose}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"
          strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  );
}

/** The details themselves. Task 10 lays these out (collage, facts, action row) through InfoContent, here. */
export function InfoBody({ info }: { info: Block[] }) {
  const draw = useContext(DrawBlocks);
  return (
    <div className="hb-info-body">
      <InInfo.Provider value={true}>{draw ? draw(info) : null}</InInfo.Provider>
    </div>
  );
}
