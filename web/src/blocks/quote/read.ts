import { clean, firstText, firstWords, httpsNoted, num, type Trail } from "../../core/fields";

export type QuoteBlock = {
  type: "quote"; text: string; source: string; author?: string; rating?: number; url?: string;
};

/**
 * quote: a short line someone else wrote, with where it came from. Text (also `quote`; up to 300, cut between words),
 * source (up to 60: the site or person), author (up to 60), rating (0 to 5; anything else is left out with a note) and
 * url (must be https; else left out with a note).
 *   {type: "quote", quote: "Lovely view", author: "Asha", source: "Google Maps", rating: 9}
 *     → {type: "quote", text: "Lovely view", author: "Asha", source: "Google Maps"}, with a note that the rating was left out
 * Dropped: no text, or no source.
 */
export function readQuote(raw: any, here: Trail): QuoteBlock | null {
  const text = firstWords([raw.text, raw.quote], 300);
  if (!text) return here.drop("quote needs text");
  const source = firstWords([raw.source], 60);
  if (!source) return here.drop("quote needs a source: the site or person it came from");
  let rating = num(raw.rating) ?? undefined;
  if (raw.rating != null && (rating === undefined || rating < 0 || rating > 5)) {
    here.at("rating").drop("rating is 0 to 5; left out");
    rating = undefined;
  }
  return clean({
    type: "quote" as const, text, source, author: firstText([raw.author], 60), rating,
    url: httpsNoted(raw.url, here, "url"),
  });
}
