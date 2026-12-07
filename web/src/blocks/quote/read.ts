import { clean, filledFirst, firstText, firstWords, httpsNoted, num, type Trail } from "../../core/fields";

export type QuoteBlock = {
  type: "quote"; text: string; source: string; author?: string; rating?: number; url?: string;
};

// Twice the Python check's limits (text 300, source and author 60): it counts an emoji as one character and JS
// as two, so text it accepted is never cut here. Only a board edited by hand can be longer.
const TEXT_MAX = 600, SOURCE_MAX = 120, AUTHOR_MAX = 120;

/**
 * quote: a short line someone else wrote, with where it came from. Text (also `quote`; up to 600, cut between words),
 * source (up to 120: the site or person), author (up to 120), rating (0 to 5; anything else is left out with a note)
 * and url (must be https; else left out with a note).
 *   {type: "quote", quote: "Lovely view", author: "Asha", source: "Google Maps", rating: 9}
 *     → {type: "quote", text: "Lovely view", author: "Asha", source: "Google Maps"}, with a note that the rating was left out
 * Dropped: no text, or no source.
 */
export function readQuote(raw: any, here: Trail): QuoteBlock | null {
  const text = firstWords(filledFirst([raw.text, raw.quote]), TEXT_MAX);
  if (!text) return here.drop("quote needs text");
  const source = firstWords([raw.source], SOURCE_MAX);
  if (!source) return here.drop("quote needs a source: the site or person it came from");
  let rating = num(raw.rating) ?? undefined;
  if (raw.rating != null && (rating === undefined || rating < 0 || rating > 5)) {
    here.at("rating").drop("rating is 0 to 5; left out");
    rating = undefined;
  }
  return clean({
    type: "quote" as const, text, source, author: firstText([raw.author], AUTHOR_MAX), rating,
    url: httpsNoted(raw.url, here, "url"),
  });
}
