import { clean, filledFirst, firstText, firstWords, httpsNoted, type Trail } from "../../core/fields";

export type PersonBlock = { type: "person"; name: string; role?: string; image?: string; url?: string };

// Twice the Python check's limits (name 60, role 80): it counts an emoji as one character and JS as two, so
// text it accepted is never cut here. Only a board edited by hand can be longer.
const NAME_MAX = 120, ROLE_MAX = 160;

/**
 * person: one named person (a speaker, a host, a contact) with a role, a photo and a page. Name (up to 120), role
 * (also `subtitle`; up to 160), image (also `photo`) and url, both of which must be https; a link that isn't is left
 * out with a note.
 *   {type: "person", name: "Ada Lovelace", subtitle: "Speaker", photo: "http://x.example/a.jpg"}
 *     → {type: "person", name: "Ada Lovelace", role: "Speaker"}, with a note that the photo was left out
 * Dropped: no name.
 */
export function readPerson(raw: any, here: Trail): PersonBlock | null {
  const name = firstWords([raw.name], NAME_MAX);
  if (!name) return here.drop("person needs a name");
  return clean({
    type: "person" as const, name, role: firstText(filledFirst([raw.role, raw.subtitle]), ROLE_MAX),
    image: httpsNoted(raw.image ?? raw.photo, here, "image"), url: httpsNoted(raw.url, here, "url"),
  });
}
