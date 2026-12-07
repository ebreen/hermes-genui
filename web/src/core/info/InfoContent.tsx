// Details as GenUI lays them out, the same in the panel (InfoPanel.tsx) and the peek (InfoPeek.tsx): the heading row
// (the title, with the item's time · place under it, and the ✕), then the body arranged by arrangeInfo (arrange.ts):
// the collage or the captions line, the other blocks in order with the facts list where the table was, and the
// action row.
// `compact` is the peek: photos two side by side, tighter facts, buttons full width.
// The body's blocks are drawn with the board's own drawing (DrawBlocks), each knowing it sits in details (InInfo, so
// none shows a ⓘ of its own) and with the board's placement unsaid, so details read left on a centred board too.
// The body and the action row are drawn as one list and split after, so every block keeps the slot chain it would
// have as one list (core/blockState.ts): two links with the same words can't share one.
import { useContext, useMemo, type Ref } from "react";
import type { Block } from "../../registry";
import { InlineText } from "../../lib/InlineText";
import { BoardAlign } from "../boardAlign";
import { arrangeInfo } from "./arrange";
import { Collage } from "./Collage";
import { DrawBlocks, HostCapsContext, InInfo } from "./context";
import { InfoHead } from "./InfoParts";

export function InfoContent({ title, meta, info, compact, onClose, titleId, titleRef }: {
  title: string; meta?: string; info: Block[]; compact: boolean;
  onClose: () => void; titleId?: string; titleRef?: Ref<HTMLDivElement>;
}) {
  const draw = useContext(DrawBlocks);
  const caps = useContext(HostCapsContext);
  const { collage, captions, facts, factsAt, body, actions } = useMemo(() => arrangeInfo(info, caps), [info, caps]);
  const drawn = draw ? draw([...body, ...actions]) : [];
  // The facts list sits where the model wrote its table, among the body's blocks.
  const split = factsAt ?? body.length;
  return (
    <>
      <InfoHead title={title} meta={meta} onClose={onClose} titleId={titleId} titleRef={titleRef} />
      <div className={compact ? "hb-info-body hb-info-compact" : "hb-info-body"}>
        <BoardAlign>
          <InInfo.Provider value={true}>
            {collage && <Collage photos={collage} compact={compact} />}
            {captions && <p className="hb-info-captions">{captions.join(" · ")}</p>}
            {drawn.slice(0, split)}
            {facts && <Facts facts={facts} />}
            {drawn.slice(split, body.length)}
            {actions.length > 0 && <div className="hb-info-actions">{drawn.slice(body.length)}</div>}
          </InInfo.Provider>
        </BoardAlign>
      </div>
    </>
  );
}

/** A two-column table as label and value lines. */
function Facts({ facts }: { facts: [string, string][] }) {
  return (
    <dl className="hb-info-facts">
      {facts.map(([label, value], i) => (
        <div key={i} className="hb-info-fact">
          <dt><InlineText text={label} /></dt>
          <dd><InlineText text={value} /></dd>
        </div>
      ))}
    </dl>
  );
}
