// How details are laid out: GenUI arranges the blocks the model wrote, so every panel and peek looks finished
// without the model saying how (InfoContent.tsx draws the result).
//   [images, text, table 2×2, link, button] → collage (the photos), body [text], facts (the table's rows) at body
//   index 1 (where the table was), actions [link, button]
// The rules, in order:
// - What the host can't do goes first. Without remote images every photo (images, image, a person's photo, a list
//   row's photo) is left out and the captions are kept, as one quiet line. Without opening outside, links,
//   calendar_add, a button that opens a page and a list row's link are left out (the row stays; a button that also
//   sends a message stays, without its url). Both reach inside a row or a section (a row left empty goes too).
// - Photos that come first become the collage (one large, two small, "+N" on the last).
// - The first plain table with exactly 2 blank column headers, at most 8 rows, no caption and no highlight becomes a
//   facts list, drawn where the table was (`factsAt`, an index into the body): a label and its value per row (the
//   guide writes the headers blank: "columns": ["", ""]). A table with header words, a caption or a highlight stays a
//   table, so none of them is lost (the text version, blocks/info_text.py, keeps it a table too).
// - The links, buttons and calendar_add the details end with become the action row.
// - Everything else is the body, in the model's order, drawn as usual.
import type { Photo } from "../../blocks/images/read";
import type { LegacyTable } from "../../blocks/table/read";
import type { Block } from "../../registry";
import type { HostCaps } from "./context";

export type InfoLayout = {
  collage?: Photo[];
  captions?: string[];
  facts?: [string, string][];
  /** Where the facts sit among the body's blocks: before body[factsAt] (after the body when it is body.length). */
  factsAt?: number;
  body: Block[];
  actions: Block[];
};

const MAX_FACTS = 8;
const ACTIONS: ReadonlySet<string> = new Set(["link", "button", "calendar_add"]);
const OUTSIDE: ReadonlySet<string> = new Set(["link", "calendar_add"]);

export function arrangeInfo(blocks: Block[], caps: HostCaps): InfoLayout {
  const captions: string[] = [];
  const kept = allowed(blocks, caps, captions);

  let collage: Photo[] | undefined;
  const first = kept[0];
  if (caps.remoteImages && first?.type === "images") {
    collage = first.images;
    kept.shift();
  }

  // The action row is the run the details end with; the facts table is never part of it.
  let start = kept.length;
  while (start > 0 && ACTIONS.has(kept[start - 1].type)) start -= 1;
  const body = kept.slice(0, start);
  const actions = kept.slice(start);

  let facts: [string, string][] | undefined;
  const at = body.findIndex(isFacts);
  if (at >= 0) {
    const [table] = body.splice(at, 1) as LegacyTable[];
    facts = table.rows.map(([label, value]) => [label ?? "", value ?? ""]);
  }
  return {
    ...(collage && { collage }),
    ...(captions.length && { captions }),
    ...(facts && { facts, factsAt: at }),
    body,
    actions,
  };
}

/** The details the host can show, and the captions of the photos left out (the rules at the top of this file). The
 *  chart's point dialog (blocks/chart/ChartDetail.tsx) draws a point's details through this too.
 *    [image "Steps down", text] without remote images → {blocks: [text], captions: ["Steps down"]} */
export function showable(blocks: Block[], caps: HostCaps): { blocks: Block[]; captions: string[] } {
  const captions: string[] = [];
  return { blocks: allowed(blocks, caps, captions), captions };
}

/** The blocks the host can show, with the captions of the photos left out added to `captions`. A block that loses
 *  nothing is handed back as it was. */
function allowed(blocks: Block[], caps: HostCaps, captions: string[]): Block[] {
  const out: Block[] = [];
  const dropPhoto = !caps.remoteImages, dropLink = !caps.openOutside;
  for (const b of blocks) {
    if (!caps.openOutside && OUTSIDE.has(b.type)) continue;
    // A button with a url opens the page (blocks/actions/Actions.tsx); one that also sends keeps only that.
    //   {label: "Book", url} → left out;  {label: "Ask", run, url} → {label: "Ask", run}
    if (dropLink && b.type === "button" && b.url) {
      if (b.run) {
        const { url: _url, ...rest } = b;
        out.push(rest);
      }
      continue;
    }
    if (!caps.remoteImages && b.type === "images") {
      for (const p of b.images) if (p.caption) captions.push(p.caption);
      continue;
    }
    if (!caps.remoteImages && b.type === "image") {
      if (b.caption) captions.push(b.caption);
      continue;
    }
    if (!caps.remoteImages && b.type === "person" && b.image) {
      const { image: _photo, ...rest } = b;
      out.push(rest);
      continue;
    }
    if (b.type === "list" && b.items.some((item) => (dropPhoto && item.image) || (dropLink && item.url))) {
      out.push({ ...b, items: b.items.map(({ image, url, ...item }) => ({
        ...item, ...(image && !dropPhoto ? { image } : {}), ...(url && !dropLink ? { url } : {}),
      })) });
      continue;
    }
    if (b.type === "row" || b.type === "section") {
      const children = allowed(b.children, caps, captions);
      if (!children.length) continue;
      out.push(children.length === b.children.length && children.every((c, i) => c === b.children[i])
        ? b : { ...b, children });
      continue;
    }
    out.push(b);
  }
  return out;
}

/** A plain (string-row) table that reads as label and value: 2 columns with blank headers, at most 8 rows, no
 *  caption, no highlight. The first such table in details is drawn as facts (panelWidth, place.ts, reads it too).
 *  columns ["", ""] → facts;  columns ["Before", "After"] → stays a table (its headers would be lost) */
export function isFacts(b: Block): b is LegacyTable {
  return b.type === "table" && !("structured" in b) && !b.caption && !b.highlight && b.columns.length === 2
    && b.columns.every((name) => !name.trim()) && b.rows.length <= MAX_FACTS;
}
