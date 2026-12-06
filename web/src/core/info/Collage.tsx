// Photos at the top of details, as a collage instead of the sideways strip (arrange.ts picks them): one large and
// two small in the panel, two side by side in the compact peek. When there are more photos than tiles, the last
// tile shows "+N" over its photo, and a tap on it opens the collage out in place into a grid of every photo, with
// "Fewer photos" under it to close it up again. Every other tile shows its caption and credit, and a tap opens that
// photo large, through the images block's own overlay (blocks/images/Images.tsx), so Esc closes the photo before the
// details.
// A photo that fails to load leaves the collage, and the next one takes its tile; when none load, the collage goes.
//   5 photos in the panel → tiles 1 (large), 2, 3 with "+2";  in the peek → tiles 1, 2 with "+3";
//   tap "+2" → all 5 in a grid and "Fewer photos"
//   1 photo → one wide tile
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { PhotoOverlay } from "../../blocks/images/Images";
import type { Photo } from "../../blocks/images/read";

export function Collage({ photos, compact }: { photos: Photo[]; compact: boolean }) {
  const [failed, setFailed] = useState<ReadonlySet<string>>(new Set());
  const [open, setOpen] = useState<Photo | null>(null);
  const [all, setAll] = useState(false);
  const root = useRef<HTMLDivElement | null>(null);
  // The tile to hand focus to once the collage opens out or closes up (the "+N" tile's place), so the keyboard
  // stays where it was.
  const focusAt = useRef<number | null>(null);
  const close = useCallback(() => setOpen(null), []);
  useLayoutEffect(() => {
    const at = focusAt.current;
    focusAt.current = null;
    if (at !== null) root.current?.querySelectorAll<HTMLElement>(".hb-collage-tile")[at]?.focus();
  }, [all]);

  const shown = photos.filter((p) => !failed.has(p.url));
  if (!shown.length) return null;
  const room = compact ? 2 : 3;
  const tiles = shown.slice(0, room);
  const more = shown.length - tiles.length;
  const fail = (url: string) => setFailed((before) => new Set(before).add(url));
  const openOut = () => {
    focusAt.current = room - 1;
    setAll(true);
  };
  // A "+N" tile opens the collage out; any other tile opens its photo large.
  const tile = (p: Photo, extra = 0) => (
    <button key={p.url} type="button" className="hb-collage-tile"
      {...(extra
        ? { onClick: openOut, "aria-label": `Show all ${shown.length} photos`, "aria-expanded": false }
        : { onClick: () => setOpen(p), "aria-label": p.caption ?? "Open photo" })}>
      <img src={p.url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => fail(p.url)} />
      {extra > 0
        ? <span className="hb-collage-more" aria-hidden="true">+{extra}</span>
        : (p.caption || p.source) && (
          <span className="hb-collage-text" aria-hidden="true">
            {p.caption && <span className="hb-collage-caption">{p.caption}</span>}
            {p.source && <span className="hb-collage-source">{p.source}</span>}
          </span>
        )}
    </button>
  );

  const opened = all && more > 0;
  const cls = opened
    ? ["hb-collage", "hb-collage-all"]
    : ["hb-collage", `hb-collage-${tiles.length}`];
  if (compact) cls.push("hb-collage-compact");
  return (
    <div ref={root} className={cls.join(" ")}>
      {opened
        ? shown.map((p) => tile(p))
        : tiles.map((p, i) => tile(p, i === tiles.length - 1 ? more : 0))}
      {opened && (
        <button type="button" className="hb-collage-fewer" aria-expanded={true}
          onClick={() => { focusAt.current = room - 1; setAll(false); }}>Fewer photos</button>
      )}
      {open && <PhotoOverlay photo={open} onClose={close} />}
    </div>
  );
}
