// How details are laid out: GenUI arranges the blocks the model wrote, so every panel and peek looks finished
// without the model saying how (InfoContent.tsx draws the result).
//   [images, text, table 2×2, link, button] → collage (the photos), body [text], facts (the table's rows),
//   actions [link, button]
// The rules, in order:
// - What the host can't do goes first. Without remote images every photo (images, image, a person's photo) is left
//   out and the captions are kept, as one quiet line. Without opening outside, links and calendar_add are left out.
//   Both reach inside a row or a section (a row left empty goes too).
// - Photos that come first become the collage (one large, two small, "+N" on the last).
// - The first plain table with exactly 2 columns, at most 8 rows and no caption becomes a facts list: a label and
//   its value per row. The column headers are not shown (the guide writes them blank: "columns": ["", ""]). A table
//   with a caption stays a table, so its caption is never lost.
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

  let facts: [string, string][] | undefined;
  const at = kept.findIndex(isFacts);
  if (at >= 0) {
    const [table] = kept.splice(at, 1) as LegacyTable[];
    facts = table.rows.map(([label, value]) => [label ?? "", value ?? ""]);
  }

  let start = kept.length;
  while (start > 0 && ACTIONS.has(kept[start - 1].type)) start -= 1;
  return {
    ...(collage && { collage }),
    ...(captions.length && { captions }),
    ...(facts && { facts }),
    body: kept.slice(0, start),
    actions: kept.slice(start),
  };
}

/** The blocks the host can show, with the captions of the photos left out added to `captions`. A block that loses
 *  nothing is handed back as it was. */
function allowed(blocks: Block[], caps: HostCaps, captions: string[]): Block[] {
  const out: Block[] = [];
  for (const b of blocks) {
    if (!caps.openOutside && OUTSIDE.has(b.type)) continue;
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

/** A plain (string-row) table that reads as label and value: 2 columns, at most 8 rows, no caption. */
function isFacts(b: Block): b is LegacyTable {
  return b.type === "table" && !("structured" in b) && !b.caption && b.columns.length === 2
    && b.rows.length <= MAX_FACTS;
}
