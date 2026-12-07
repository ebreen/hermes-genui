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
export const askAbout = (datum: string, chartTitle?: string) =>
  `Tell me more about ${datum}${chartTitle ? ` in "${chartTitle}"` : ""}`;

/** The detail dialog for one datum, with what the chart wrote for that x label: its details when it has them, else —
 *  on a chart that has details for some points — an "Ask about this point" button. A chart with none adds neither, and a point the chart cannot key (no label) gets no ask. */
export function PointDetail({ detail, onClose }: { detail: Detail; onClose: () => void }) {
  const live = useContext(PointInfo);
  const [pointInfo] = useState(live);  // as it was when the dialog opened (it mounts once per open)
  const key = detail.x;
  // Own keys only: an x label like "constructor" must not find what every object inherits.
  const info = pointInfo && key !== undefined && Object.hasOwn(pointInfo, key) ? pointInfo[key] : undefined;
  const ask = pointInfo && key !== undefined && !info ? askAbout(detail.datum, detail.chartTitle) : undefined;
  return <ChartDetail detail={detail} onClose={onClose} info={info} ask={ask} />;
}
