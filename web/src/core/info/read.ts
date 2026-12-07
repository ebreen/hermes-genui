// Reading details: the blocks an item (or a block, or a chart's point) opens in the ⓘ panel. Lenient where the Python
// check is strict: it keeps what fits, drops what doesn't and notes why, never showing broken data.
import { keepFirst, str, type Trail } from "../fields";
import type { ReadChild } from "../types";
import type { Block } from "../../registry";
import { INFO_TYPES, type ItemInfo } from "./types";

const MAX_BLOCKS = 6;
const MAX_LABELS = 12;  // core/info.py MAX_POINT_INFO: every tile of a 12-sector treemap
const TITLE_MAX = 60;

/** How many details are being read right now. Above zero, a block read is a block inside details, which holds no
 *  details of its own: nothing nests. */
let insideInfo = 0;

/** True while the blocks of some details are being read (readOne asks, so a deep child is held to the same rules). */
export function insideDetails(): boolean {
  return insideInfo > 0;
}

/** Whether a block of this type may not sit in details; notes it on `here` when so.
 *  ("checklist") → true, noted "left out of details: checklist";  ("text") → false */
export function leftOutOfDetails(kind: unknown, here: Trail): boolean {
  if (typeof kind === "string" && INFO_TYPES.has(kind)) return false;
  here.drop(`left out of details: ${kind}`);
  return true;
}

/** One list of details → its blocks (up to 6, each of an allowed type), or undefined when nothing is left. A section
 *  read here is never collapsed: the panel is the place to read it. The children are read at depth 0: details are
 *  their own surface, so layout inside them does not depend on where the owning block sits. `readChild` is the
 *  board's own reader, which holds the children of a row to the same rules.
 *   [{type: "text", text: "Hi"}, {type: "checklist", items: ["a"]}] → [{type: "text", text: "Hi"}], one note */
function readList(raw: unknown, here: Trail, readChild: ReadChild): Block[] | undefined {
  if (!Array.isArray(raw)) {
    here.drop("details must be a list of blocks");
    return undefined;
  }
  const blocks: Block[] = [];
  insideInfo++;
  try {
    raw.forEach((child, i) => {
      const at = here.at(i);
      if (child && typeof child === "object" && leftOutOfDetails((child as { type?: unknown }).type, at)) return;
      blocks.push(...readChild(child, at, 0));
    });
  } finally {
    insideInfo--;
  }
  for (const block of blocks) if (block.type === "section") block.collapsed = false;
  if (!blocks.length) {
    here.drop("details have no block it can draw");
    return undefined;
  }
  return keepFirst(blocks, MAX_BLOCKS, here, "blocks");
}

/**
 * (`depth` is accepted so every caller passes what it has, and is not used: details are read at depth 0.)
 * A block's, or an item's, `info`: the blocks its ⓘ opens. Up to 6 are kept (the rest noted); a child whose type is
 * not allowed in details is left out with a note. Details inside details are left out whole, with a note.
 *   info: [{type: "text", text: "Open 9–5"}] → [{type: "text", text: "Open 9–5"}]
 *   info: [{type: "text", text: "a"}, {type: "callout", text: "b", info: [...]}] → both, the inner info noted and dropped
 * undefined when `raw` is absent or nothing is usable.
 */
export function readInfo(raw: unknown, here: Trail, _depth: number, readChild: ReadChild): Block[] | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (insideInfo > 0) {
    here.drop("details inside details are left out");
    return undefined;
  }
  return readList(raw, here, readChild);
}

/**
 * The details an item (or a block) writes: `info` (blocks) and `info_title` (cut to 60 characters, kept only with
 * its blocks). `here` is the item's own place; notes land under it at "info".
 *   {title: "Lisbon", info: [{type: "text", text: "Hi"}], info_title: "About Lisbon"}
 *   → {info: [{type: "text", text: "Hi"}], infoTitle: "About Lisbon"};  {title: "Lisbon"} → {}
 */
export function readItemInfo(it: any, here: Trail, depth: number, readChild: ReadChild): ItemInfo {
  if (!it || typeof it !== "object" || it.info === undefined || it.info === null) return {};
  const info = readInfo(it.info, here.at("info"), depth, readChild);
  if (!info) return {};
  const infoTitle = str(it.info_title, TITLE_MAX);
  return infoTitle ? { info, infoTitle } : { info };
}

/**
 * A chart's `point_info`: details by x label, up to 12 labels. A label that isn't on the x axis is dropped with a note.
 *   x: ["Q1", "Q2"], {Q1: [text], Zz: [text]} → {Q1: [text]}, Zz noted
 * undefined when `raw` is absent or nothing is usable.
 */
export function readPointInfo(
  raw: unknown, x: (string | number)[], here: Trail, _depth: number, readChild: ReadChild,
): Record<string, Block[]> | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (insideInfo > 0) {
    here.drop("details inside details are left out");
    return undefined;
  }
  if (typeof raw !== "object" || Array.isArray(raw)) {
    here.drop("point_info must map x labels to lists of blocks");
    return undefined;
  }
  const labels = new Set(x.map(String));
  const found: [string, Block[]][] = [];
  for (const [label, list] of Object.entries(raw)) {
    const at = here.at(label);
    if (!labels.has(label)) {
      at.drop(`no such x label: ${label}`);
      continue;
    }
    const blocks = readList(list, at, readChild);
    if (blocks) found.push([label, blocks]);
  }
  const kept = keepFirst(found, MAX_LABELS, here, "labels");
  return kept.length ? Object.fromEntries(kept) : undefined;
}
