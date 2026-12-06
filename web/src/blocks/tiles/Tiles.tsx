// Cover cards to explore: a photo (or a colour wash), an optional icon, a title and a line. A tap on a card with `ask`
// puts its question in the composer for the user to send; one with `run` sends its message at once.
// A tile with details (`info`) has an ⓘ in its top-right corner. A tile that sends or fills keeps that tap: only the ⓘ
// opens details (a tile with neither opens them on a tap, a pointer convenience; the ⓘ is the keyboard way in). The
// open details sit once after the tiles, with a notch under the tile.
import { useContext, useRef, useState } from "react";
import { ItemPeek, StripPeeks } from "../../core/info/ItemPeek";
import { useInfo } from "../../core/info/useInfo";
import { BlockActions } from "../../host/actions";
import type { TileItem } from "./read";
import { Icon } from "../../lib/Icon";

// Chart colours dark enough for white text (amber, cyan and lime are too light), taken in turn.
const WASHES = [1, 4, 8, 3, 6];

export function Tiles({ items }: { items: TileItem[] }) {
  return (
    <StripPeeks has={items.some((tile) => tile.info?.length)}>
      <div className="hb-tiles">
        {items.map((tile, i) => <Tile key={i} tile={tile} wash={WASHES[i % WASHES.length]} id={`items.${i}`} />)}
      </div>
    </StripPeeks>
  );
}

/**
 * What a tap on a tile does: run sends at once, ask fills the composer, neither does nothing (the card is disabled).
 *   {run: "Add a Gion walk"} → send("Add a Gion walk");  {ask: "Add Arashiyama"} → fill("Add Arashiyama")
 */
function tapOf(tile: TileItem, send: (t: string) => void, fill: (t: string) => void): (() => void) | undefined {
  if (tile.run) return () => send(tile.run!);
  if (tile.ask) return () => fill(tile.ask!);
  return undefined;
}

// `id` is the tile's index path, e.g. "items.2" (useInfo puts the block's slot in front).
function Tile({ tile, wash, id }: { tile: TileItem; wash: number; id: string }) {
  const { send, fill } = useContext(BlockActions);
  const details = useInfo({ info: tile.info, title: tile.infoTitle ?? tile.title, id });
  const cell = useRef<HTMLDivElement | null>(null);
  const [photoFailed, setPhotoFailed] = useState(false);
  const tap = tapOf(tile, send, fill);
  const colour = `var(--hb-chart-${wash})`;
  const content = (
    <>
      {tile.image && !photoFailed && (
        <img src={tile.image} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setPhotoFailed(true)} />
      )}
      {tile.icon && <span className="hb-tile-icon"><Icon name={tile.icon} size={18} stroke={2.2} /></span>}
      <span className="hb-tile-text">
        <span className="hb-tile-title">{tile.title}</span>
        {tile.subtitle && <span className="hb-tile-subtitle">{tile.subtitle}</span>}
      </span>
    </>
  );
  const style = { background: `linear-gradient(140deg, ${colour}, color-mix(in srgb, ${colour} 55%, #140c24))` };
  const open = details.has && !tap ? details.open : undefined;
  const card = tap
    ? <button type="button" className="hb-tile" onClick={tap} title={tile.run} style={style}>{content}</button>
    : <div className={open ? "hb-tile hb-tile-static hb-tile-open" : "hb-tile hb-tile-static"} style={style} onClick={open}>{content}</div>;
  if (!details.has) return card;
  // The ⓘ is a button of its own, so it sits beside the tile (never inside a tile that is a button), in a cell that
  // takes the tile's place in the grid; the open details go to the one place after the grid.
  return (
    <div ref={cell} className="hb-tile-cell">
      {card}
      {details.mark}
      <ItemPeek peek={details.peek} item={cell} />
    </div>
  );
}
