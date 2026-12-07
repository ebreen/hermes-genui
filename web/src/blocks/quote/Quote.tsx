// A line someone else wrote, in quotes, with its stars (when rated) and "— author · source". The source is a link only
// when it has an https url and the host can open things outside.
import { useContext } from "react";
import { HostCapsContext } from "../../core/info/context";
import type { QuoteBlock } from "./read";

const STAR_COUNT = 5;

/** A rating as the label says it: 4.5 → "Rated 4.5 of 5";  4 → "Rated 4 of 5";  4.25 → "Rated 4.3 of 5" */
function ratingLabel(rating: number): string {
  return `Rated ${Math.round(rating * 10) / 10} of ${STAR_COUNT}`;
}

export function Quote({ text, source, author, rating, url }: Omit<QuoteBlock, "type">) {
  const { openOutside } = useContext(HostCapsContext);
  const from = url && openOutside ? <a href={url} target="_blank" rel="noreferrer">{source}</a> : source;
  return (
    <figure className="hb-quote">
      <blockquote className="hb-quote-text">{`“${text}”`}</blockquote>
      <figcaption className="hb-quote-by">
        {rating !== undefined && (
          <span className="hb-quote-stars" role="img" aria-label={ratingLabel(rating)}>
            <span className="hb-quote-stars-fill" style={{ width: `${(rating / STAR_COUNT) * 100}%` }} aria-hidden="true">
              {"★".repeat(STAR_COUNT)}
            </span>
            <span aria-hidden="true">{"★".repeat(STAR_COUNT)}</span>
          </span>
        )}
        <span>{author ? <>— {author} · {from}</> : <>— {from}</>}</span>
      </figcaption>
    </figure>
  );
}
