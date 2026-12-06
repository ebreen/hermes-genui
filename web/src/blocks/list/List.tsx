// Rich rows: a rank number, then an icon or photo (or, with neither, the title's first letter in a coloured circle), a
// title with a line under it, and a value on the right. A row with `run` sends that message when tapped; a row with a
// url is a plain link that opens in the browser.
// A row with details (`info`) has an ⓘ at its right end and its details open right under it. A row with a `run` or a
// url keeps that tap: only the ⓘ opens details (it sits beside the button or link, never inside it). A row with
// neither opens them on a tap anywhere (the ⓘ is the keyboard way in).
import { useContext, useState } from "react";
import { useInfo } from "../../core/info/useInfo";
import { BlockActions } from "../../host/actions";
import type { ListBlock, ListItem } from "./read";
import { InlineText } from "../../lib/InlineText";
import { Icon } from "../../lib/Icon";
import { avatarColour, initialOf, rowLead } from "./rowAvatar";

export function List({ title, ranked, items, max }: ListBlock) {
  // A track is drawn for every row that wrote a bar, even when every bar is 0 and there is no max: no ceiling means
  // the largest bar, and 0 is a real one. `hasBars` gives the rows a shared, fixed-width value column so the tracks
  // line up whatever the values are; a list without bars keeps its plain value column.
  const hasBars = items.some((item) => item.bar !== undefined);
  const ceiling = max ?? Math.max(0, ...items.map((item) => item.bar ?? 0));
  return (
    <div className={hasBars ? "hb-card hb-list hb-list-bars" : "hb-card hb-list"}>
      {title && <div className="hb-list-heading"><InlineText text={title} /></div>}
      {items.map((item, i) => <ListRow key={i} item={item} rank={ranked ? i + 1 : null} ceiling={ceiling} id={`items.${i}`} />)}
    </div>
  );
}

function ListRow({ item, rank, ceiling, id }: { item: ListItem; rank: number | null; ceiling: number; id: string }) {
  const { send } = useContext(BlockActions);
  const details = useInfo({ info: item.info, title: item.infoTitle ?? item.title, id });
  const [photoFailed, setPhotoFailed] = useState(false);
  const lead = rowLead(item, rank !== null, photoFailed);
  const width = ceiling > 0 ? Math.max(0, Math.min(1, (item.bar ?? 0) / ceiling)) * 100 : 0;
  const body = (
    <>
      {rank !== null && <span className="hb-list-rank">{rank}</span>}
      {lead === "image" && (
        <img className="hb-list-photo" src={item.image} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setPhotoFailed(true)} />
      )}
      {lead === "icon" && item.icon && <span className="hb-list-icon"><Icon name={item.icon} size={17} stroke={2.2} /></span>}
      {lead === "initial" && (
        <span className="hb-list-initial" style={{ background: avatarColour(item.title) }} aria-hidden="true">{initialOf(item.title)}</span>
      )}
      <span className="hb-list-body">
        <span className="hb-list-title"><InlineText text={item.title} /></span>
        {item.subtitle && <span className="hb-list-subtitle"><InlineText text={item.subtitle} /></span>}
      </span>
      {(item.bar !== undefined || item.value) && (
        <span className="hb-list-tail">
          {item.bar !== undefined && (
            <span className="hb-list-bar" aria-hidden="true">
              <span className="hb-list-bar-fill" style={{ width: `${width}%` }} />
            </span>
          )}
          {item.value && <span className="hb-list-value"><InlineText text={item.value} /></span>}
        </span>
      )}
      {(item.run || item.url) && <Chevron />}
    </>
  );
  // Always a fragment around the row and its peek, so opening the details never remounts the row and its ⓘ.
  if (item.run || item.url) {
    const run = item.run;
    const link = run
      ? <button type="button" className="hb-list-row hb-list-link hb-list-button" title={run} onClick={() => send(run)}>{body}</button>
      : <a className="hb-list-row hb-list-link" href={item.url} target="_blank" rel="noreferrer">{body}</a>;
    // The ⓘ is a button of its own, so it sits beside the row's button or link, in a wrapper that draws the row line.
    return details.has
      ? <><div className="hb-list-split">{link}{details.mark}</div>{details.peek}</>
      : <>{link}{details.peek}</>;
  }
  return (
    <>
      <div className={details.has ? "hb-list-row hb-list-open" : "hb-list-row"} onClick={details.has ? details.open : undefined}>
        {body}{details.mark}
      </div>
      {details.peek}
    </>
  );
}

function Chevron() {
  return (
    <svg className="hb-list-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}
