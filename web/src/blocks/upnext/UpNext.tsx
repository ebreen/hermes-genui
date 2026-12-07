// What's coming, after Odie's Today: a row of cards you swipe through, each with its weekday and where it came from,
// the day as a big number, an illustration for its kind, the title, and the time or amount. A tap asks about it.
// A card with details (`info`) has an ⓘ in its bottom-right corner; only the ⓘ opens them (a tap on the card still
// fills the composer). In the sideways row they open once after the row, with a notch under the card; in the compact
// grid (which wraps) they open right after the card, as a full-width row under the card's own row.
import { useContext, type CSSProperties } from "react";
import { ItemPeek, StripPeeks } from "../../core/info/ItemPeek";
import { useInfo } from "../../core/info/useInfo";
import { BlockActions } from "../../host/actions";
import { EventArt, kindVars } from "../../lib/EventArt";
import { Icon } from "../../lib/Icon";
import type { UpNextBlock, UpNextItem } from "./read";

const dayOf = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};

// `id` is the card's index path, e.g. "items.2" (useInfo puts the block's slot in front).
function Card({ item, compact, id }: { item: UpNextItem; compact?: boolean; id: string }) {
  const { fill } = useContext(BlockActions);
  const details = useInfo({ info: item.info, title: item.infoTitle ?? item.title, meta: item.time ?? item.amount, id });
  const day = dayOf(item.date);
  const card = (
    <button type="button" className="hb-up-card" style={kindVars(item.kind) as CSSProperties}
      onClick={() => fill(item.ask ?? `Tell me about ${item.title}`)}>
      <span className="hb-up-top">
        <span>
          <span className="hb-up-weekday">
            {day.toLocaleDateString("en-GB", { weekday: "short" })}
            {item.source && <span className="hb-up-source" title={item.source === "mail" ? "From mail" : "From calendar"}>
              <Icon name={item.source === "mail" ? "mail" : "cal"} size={11} stroke={2.4} /></span>}
          </span>
          <span className="hb-up-day">{day.getDate()}</span>
        </span>
        <EventArt kind={item.kind} size={compact ? 36 : 56} />
      </span>
      <span className="hb-up-title">{item.title}</span>
      {item.state && item.stateText && (
        <span className={`hb-up-state hb-up-state-${item.state}`}>{item.stateText}</span>)}
      {(item.time || item.amount) && <span className="hb-up-meta">{item.time ?? item.amount}</span>}
    </button>
  );
  if (!details.has) return card;
  // The ⓘ is a button of its own, so it sits beside the card's button (never inside it) in a cell that takes the
  // card's place in the row. The open details go to the strip's one place after the row, or (compact) right after
  // the cell, as a child of the grid. Always a fragment, so opening them never remounts the cell and its ⓘ.
  return (
    <>
      <div className="hb-up-cell">
        {card}
        {details.mark}
      </div>
      <ItemPeek peek={details.peek} />
    </>
  );
}

export function UpNext({ title, items, compact }: UpNextBlock) {
  return (
    <div className="hb-up">
      {title && <div className="hb-up-heading">{title}</div>}
      <StripPeeks has={items.some((item) => item.info?.length)} inline={compact}>
        <div className={compact ? "hb-up-row hb-up-compact" : "hb-up-row"}>
          {items.map((item, i) => <Card key={i} item={item} compact={compact} id={`items.${i}`} />)}
        </div>
      </StripPeeks>
    </div>
  );
}
