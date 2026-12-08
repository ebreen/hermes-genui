// What details (the panel a ⓘ opens) are made of, as the readers keep them. Reading is in read.ts.
import type { Block } from "../../registry";

/** The block types that may sit inside details: the same list as the Python check. Anything else is left out. */
export const INFO_TYPES: ReadonlySet<string> = new Set([
  "images", "image", "text", "heading", "table", "chart", "kpis", "stat", "list", "link", "button", "actions",
  "badge", "callout", "source", "divider", "row", "section", "calendar_add", "person", "quote", "weather",
]);

/** The block types that never carry details of their own (an item inside one still can). */
export const NO_OWN_INFO: ReadonlySet<string> = new Set([
  "row", "section", "grid", "columns", "tabs", "heading", "text", "divider", "badge", "include",
]);

/** What an item (or a block) says about its details: the blocks, and the short title over them. */
export type ItemInfo = { info?: Block[]; infoTitle?: string };

/** A block's details; every block may carry them, so this reads them without each block type naming the fields. */
export function infoOf(block: Block): ItemInfo {
  const { info, infoTitle } = block as ItemInfo;
  return { ...(info && { info }), ...(infoTitle && { infoTitle }) };
}
