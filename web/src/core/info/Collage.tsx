// Photos at the top of details, as a collage instead of the sideways strip (arrange.ts picks them): one large and
// two small in the panel, two side by side in the compact peek. When there are more photos than tiles, the last
// tile shows "+N" over its photo; every other tile shows its caption and credit. A tap opens that photo large,
// through the images block's own overlay (blocks/images/Images.tsx), so Esc closes the photo before the details.
// A photo that fails to load leaves the collage, and the next one takes its tile; when none load, the collage goes.
//   5 photos in the panel → tiles 1 (large), 2, 3 with "+2";  in the peek → tiles 1, 2 with "+3"
//   1 photo → one wide tile
import { useCallback, useState } from "react";
import { PhotoOverlay } from "../../blocks/images/Images";
import type { Photo } from "../../blocks/images/read";

export function Collage({ photos, compact }: { photos: Photo[]; compact: boolean }) {
  const [failed, setFailed] = useState<ReadonlySet<string>>(new Set());
  const [open, setOpen] = useState<Photo | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const shown = photos.filter((p) => !failed.has(p.url));
  if (!shown.length) return null;
  const tiles = shown.slice(0, compact ? 2 : 3);
  const more = shown.length - tiles.length;
  const fail = (url: string) => setFailed((before) => new Set(before).add(url));
  const cls = ["hb-collage", `hb-collage-${tiles.length}`, ...(compact ? ["hb-collage-compact"] : [])];

  return (
    <div className={cls.join(" ")}>
      {tiles.map((p, i) => {
        const extra = i === tiles.length - 1 ? more : 0;
        const name = p.caption ?? "Open photo";
        return (
          <button key={p.url} type="button" className="hb-collage-tile" onClick={() => setOpen(p)}
            aria-label={extra ? `${name}, and ${extra} more` : name}>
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
      })}
      {open && <PhotoOverlay photo={open} onClose={close} />}
    </div>
  );
}
