// A strip of real photos, each with its caption and credit. A photo that fails to load (a dead link, a hotlink
// block) hides itself; when none load the strip disappears. Clicking one opens it full size.
// A photo with details (`info`) has an ⓘ in its top-right corner, a button of its own beside the photo's: a click on
// the photo still opens it large and only the ⓘ opens details. In a sideways strip they sit once after the strip
// (core/info/ItemPeek.tsx); in the grid they are a row of the grid right after the photo's own row (images.css), so on
// a phone, where the grid is one column, they open under the photo tapped.
import { useEffect, useState, type ReactNode } from "react";
import { ItemPeek, StripPeeks } from "../../core/info/ItemPeek";
import { useInfo } from "../../core/info/useInfo";
import { isTopLayer, popLayer, pushLayer } from "../../core/overlays";
import type { ImagesBlock, Photo } from "./read";

const GRID_FROM = 4; // four or more pictures open a compact grid; no layout field for the model to write

export function Images({ block }: { block: ImagesBlock }) {
  const [failed, setFailed] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<Photo | null>(null);
  // Each photo keeps its place in the block (its id for details), whichever of the others failed to load.
  const shown = block.images.map((photo, i) => ({ photo, i })).filter(({ photo }) => !failed.has(photo.url));
  if (!shown.length) return null;
  const fail = (url: string) => setFailed((before) => new Set(before).add(url));
  const grid = shown.length >= GRID_FROM;

  // In the grid each photo's details follow it (inline); a photo that fails to load can turn the grid back into a
  // strip, and the photos stay mounted through that.
  return (
    <figure className={grid ? "hb-photos hb-photos-grid" : "hb-photos"}>
      {block.title && <figcaption className="hb-chart-title">{block.title}</figcaption>}
      <StripPeeks has={shown.some(({ photo }) => photo.info?.length)} inline={grid}>
        <div className="hb-photo-strip">
          {shown.map(({ photo, i }) => (
            <PhotoCard key={photo.url} photo={photo} grid={grid} id={`images.${i}`} onOpen={() => setOpen(photo)}
              onFail={() => fail(photo.url)} />
          ))}
        </div>
      </StripPeeks>
      {open && <PhotoOverlay photo={open} onClose={() => setOpen(null)} />}
    </figure>
  );
}

/** One photo: the picture and its words open it large, the download link downloads it, and, with details, the ⓘ in
 *  the photo's corner opens them (its peek goes to the strip's one place after it, or follows it in the grid). `id`
 *  is the photo's index path ("images.2"; useInfo puts the block's slot in front). The same one mark in the strip and
 *  in the grid. */
function PhotoCard({ photo: p, grid, id, onOpen, onFail }: {
  photo: Photo; grid: boolean; id: string; onOpen: () => void; onFail: () => void;
}) {
  const details = useInfo({ info: p.info, title: p.infoTitle ?? p.caption ?? "Photo", id });
  const download: ReactNode = (
    <a className="hb-photo-download" href={p.url} download={p.caption || "photo"} aria-label={`Download ${p.caption ?? "photo"}`}
       onClick={(e) => e.stopPropagation()}><span aria-hidden="true">↓</span></a>
  );
  const picture = <img src={p.url} alt={p.caption ?? ""} loading="lazy" referrerPolicy="no-referrer" onError={onFail} />;
  const words = (
    <>
      {p.caption && <span className="hb-photo-caption">{p.caption}</span>}
      {p.source && <span className="hb-photo-source">{p.source}</span>}
    </>
  );
  const drawn = grid ? (
    <div className={details.has ? "hb-photo hb-photo-info" : "hb-photo"}>
      <button type="button" className="hb-photo-open" onClick={onOpen} aria-label={p.caption ?? "Open photo"}>{picture}</button>
      <div className="hb-photo-text">
        <button type="button" className="hb-photo-label" onClick={onOpen}>{words}</button>
        {download}
      </div>
      {details.mark}
    </div>
  ) : (
    <div className={details.has ? "hb-photo hb-photo-info" : "hb-photo"}>
      <button type="button" className="hb-photo-open" onClick={onOpen} aria-label={p.caption ?? "Open photo"}>
        {picture}
        {(p.caption || p.source) && <span className="hb-photo-text">{words}</span>}
      </button>
      {download}
      {details.mark}
    </div>
  );
  if (!details.has) return drawn;
  return <>{drawn}<ItemPeek peek={details.peek} /></>;
}

/** The photo full size, fixed over the window (plugins get no react-dom, so no portal); a click anywhere
 *  or Escape closes it — but only while it is the topmost layer: a chart detail opened under a photo keeps
 *  its keys for when the photo closes again (core/overlays.ts). Details' collage (core/info/Collage.tsx) opens
 *  its photos through this one too. */
export function PhotoOverlay({ photo, onClose }: { photo: Photo; onClose: () => void }) {
  useEffect(() => {
    const layer = pushLayer();  // the photo is the topmost thing a key can answer while it is up
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !isTopLayer(layer)) return;  // (core/overlays.ts)
      e.stopImmediatePropagation();  // one keypress steps down exactly one layer, never two
      onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      popLayer(layer);
    };
  }, [onClose]);
  return (
    <div className="hb-photo-overlay" role="dialog" aria-label={photo.caption ?? "Photo"} onClick={onClose}>
      <img src={photo.url} alt={photo.caption ?? ""} referrerPolicy="no-referrer" />
      {(photo.caption || photo.source) && (
        <div className="hb-photo-overlay-text">
          {photo.caption}
          {photo.source && <span> · {photo.source}</span>}
        </div>
      )}
    </div>
  );
}
