// A chart's point details, handed from the chart to whichever drawing opens the dialog: Chart.tsx provides the
// block's pointInfo ({"Q1": [blocks]}) once, and every drawing mounts <PointDetail> where it used to mount
// <ChartDetail>, so the nine-odd drawings (and the stats kinds' shared frame) thread nothing through their props.
// The dialog keeps the point_info it opened with, as the drawing keeps the values (Detail) it opened with: a live
// update while it is open never shows new details beside old values. The next open reads the chart's current ones.
//   open Q1 ("Launch quarter"), an update rewrites Q1's details → still "Launch quarter"; close, open Q1 → the new ones
import { createContext, useContext, useState } from "react";
import type { Block } from "../../registry";
import { ChartDetail, type Detail } from "./ChartDetail";

/** The chart's point_info, or undefined for a chart that has none. */
export const PointInfo = createContext<Record<string, Block[]> | undefined>(undefined);

/** The question "Ask about this point" puts in the composer.
 *    ("Q2", "Revenue") → Tell me more about Q2 in "Revenue";  ("Q2", undefined) → Tell me more about Q2 */
export const askAbout = (datum: string, chartTitle?: string, names: string[] = [], total = names.length) => {
  const listed = names.slice(0, 10);
  const more = Math.max(0, total - listed.length);
  const summary = listed.length
    ? `${listed.join(", ")}${more ? ` and ${more} more` : ""}`
    : more ? `and ${more} more` : "";
  return `Tell me more about ${datum}${chartTitle ? ` in "${chartTitle}"` : ""}${total ? ` (${total}): ${summary}` : ""}`;
};

function recordNames(blocks: Block[]): { names: string[]; total: number } {
  const find = (items: Block[]): { names: string[]; total: number } | undefined => {
    for (const block of items) {
      if (block.type === "table") {
        const table = block as any;
        const rows = table.rows ?? [];
        const firstId = table.columns?.[0]?.id;
        const names = rows.map((row: any) => Array.isArray(row)
          ? row[0]
          : (firstId === undefined ? undefined : row.cells?.[firstId])?.text ?? "").filter(Boolean);
        return { names, total: rows.length };
      }
      if (block.type === "list") {
        const rows = (block as any).items ?? [];
        const names = rows.map((row: any) => row.title ?? row.text).filter(Boolean);
        return { names, total: names.length };
      }
      if (["row", "section", "grid", "columns"].includes(block.type)) {
        const nested = find((block as any).children ?? []);
        if (nested) return nested;
      }
    }
    return undefined;
  };
  return find(blocks) ?? { names: [], total: 0 };
}

/** The detail dialog for one datum, with what the chart wrote for that x label: its details when it has them, else —
 *  on a chart that has details for some points — an "Ask about this point" button. A chart with none adds neither, and a point the chart cannot key (no label) gets no ask. */
export function PointDetail({ detail, onClose }: { detail: Detail; onClose: () => void }) {
  const live = useContext(PointInfo);
  const [pointInfo] = useState(live);  // as it was when the dialog opened (it mounts once per open)
  const key = detail.x;
  // Own keys only: an x label like "constructor" must not find what every object inherits.
  const info = pointInfo && key !== undefined && Object.hasOwn(pointInfo, key) ? pointInfo[key] : undefined;
  const records = info ? recordNames(info) : { names: [], total: 0 };
  const { names, total } = records;
  const ask = key !== undefined ? askAbout(detail.datum, detail.chartTitle, names, total) : undefined;
  return <ChartDetail detail={detail} onClose={onClose} info={info} ask={ask} />;
}
