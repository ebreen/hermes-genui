// The shell the nine "stats" kinds share (gauge, bullet, funnel, pareto, radar, control, bubble, box, treemap), so each
// feeds the SAME hover card (ChartTip), keyboard pick (pickKeys) and tap-to-detail (ChartDetail) as bar, line, pie and
// scatter. A kind only says how many things can be picked, which one is under a drawing point, and what to tell about
// each; the frame does the rest: one svg drawn at the width the card has on screen (1 unit = 1 px, no viewBox
// stretching), the pick surviving the dialog opening and closing, and the figure shell the PNG export already reads
// (title, legend, caveat, source). Everything the export needs is one svg inside one figure.hb-chart.
import { useContext, useMemo, useRef, useState, type PointerEvent, type ReactNode, type RefObject } from "react";
import { InInfo } from "../../core/info/context";
import { pointKeys, type ChartSpec } from "./chartData";
import { pickKeys } from "./pick";
import { ChartTip, type Tip } from "./ChartTip";
import { KIND_WORDS, type Detail } from "./ChartDetail";
import { PointDetail } from "./PointDetail";
import { useWidth } from "./useWidth";

/** What a kind tells the frame. All coordinates are drawing units (= px). */
export type StatPick = {
  /** the drawing's height */
  H: number;
  /** how many things can be picked, in the order the arrow keys walk them */
  n: number;
  /** the thing under a drawing point, or null */
  locate: (x: number, y: number) => number | null;
  /** the hover card for thing i */
  tip: (i: number) => Tip | null;
  /** a note for its detail dialog, beyond the card's rows */
  note?: (i: number) => string | undefined;
  /** arrow keys step up and down as well (rows read top to bottom) */
  vertical?: boolean;
};

/** The frame's state for one drawing: `build` makes the kind's layout (plus what to pick in it) for the measured
 *  width; the frame hands it back as `m`, with the props that make the svg interactive. */
export function useStatFrame<M extends StatPick>(spec: ChartSpec, build: (width: number) => M) {
  const plot = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const width = useWidth(plot);
  const [hover, setHover] = useState<number | null>(null);
  const [drill, setDrill] = useState<Detail | null>(null);
  const inInfo = useContext(InInfo);  // a chart inside details shows its hover values but opens no dialog
  const down = useRef<{ x: number; y: number } | null>(null);
  const p = useMemo(() => build(width), [spec, width]);  // eslint-disable-line react-hooks/exhaustive-deps

  const at = (e: PointerEvent): number | null => {
    const r = svg.current?.getBoundingClientRect();
    if (!r || !r.width || !r.height) return null;
    return p.locate(((e.clientX - r.left) / r.width) * width, ((e.clientY - r.top) / r.height) * p.H);
  };
  // The tip's title is the point's name for every stats kind that has names (pointKeys: the x label, a bubble's own
  // name); a mark the drawing names itself (a gauge's target) has no name to look details up by.
  const keys = useMemo(() => new Set(pointKeys(spec)), [spec]);
  const tipAt = (i: number): Tip | null => {
    const t = p.tip(i);
    return t && { ...t, key: keys.has(t.title) ? t.title : undefined };
  };
  const tip = hover === null ? null : tipAt(hover);
  const detailOf = (i: number): Detail | null => {
    const t = tipAt(i);
    return t && { datum: t.title, x: t.key, chartTitle: spec.title, kind: KIND_WORDS[spec.type], rows: t.rows,
      note: p.note?.(i) ?? t.note, source: spec.source };
  };
  const open = (i: number | null) => {
    const d = i === null ? null : detailOf(i);
    if (d && !inInfo) setDrill(d);
  };
  const close = () => {
    setDrill(null);
    svg.current?.focus();  // the dialog hands the keyboard back to the drawing it opened from
  };
  // Losing focus to the dialog is not leaving the drawing: the pick must survive open and close.
  const choose = (i: number | null) => { if (i !== null || !drill) setHover(i); };

  const svgProps = {
    ref: svg,
    ...pickKeys(p.n, hover, choose, p.vertical ?? false, () => open(hover)),
    onPointerDown: (e: PointerEvent) => { down.current = { x: e.clientX, y: e.clientY }; setHover(at(e)); },
    onPointerMove: (e: PointerEvent) => { if (e.buttons || e.pointerType === "mouse") setHover(at(e)); },
    onPointerLeave: () => choose(null),
    onClick: (e: PointerEvent) => {
      const d = down.current;  // a click that never moved off its mark drills into it; a scrub does not
      if (d && Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) < 8) open(at(e));
    },
  };
  return { plot, width, hover, tip, drill, close, svgProps, m: p };
}

type Frame = Omit<ReturnType<typeof useStatFrame>, "m">;

/** The figure: title, the drawing (an svg at its true size), the hover card, an optional legend and note under it,
 *  the caveat, the source — and, beside the card, the detail dialog while one is open. */
export function StatFigure({ spec, fallback, frame, height, label, children, legend, note }: {
  spec: ChartSpec; fallback: string; frame: Frame; height: number; label: string;
  children: ReactNode; legend?: ReactNode; note?: ReactNode;
}) {
  return (
    <>
      <figure className={`hb-card hb-chart hb-stat hb-stat-${spec.type}`}>
        <figcaption className="hb-chart-head">
          <span className="hb-chart-title">{spec.title ?? spec.series[0]?.name ?? fallback}</span>
        </figcaption>
        <div ref={frame.plot as RefObject<HTMLDivElement>} className="hb-chart-plot">
          <svg {...(frame.svgProps as object)} width="100%" height={height} viewBox={`0 0 ${frame.width} ${height}`}
            className="hb-chart-svg" role="img" aria-label={label}>
            {children}
          </svg>
          <ChartTip tip={frame.tip} />
        </div>
        {legend}
        {note}
        {spec.caveat && <div className="hb-chart-caveat">{spec.caveat}</div>}
        {spec.source && <div className="hb-chart-source">{spec.source}</div>}
      </figure>
      {frame.drill && <PointDetail detail={frame.drill} onClose={frame.close} />}
    </>
  );
}

/** The dimmer a mark takes while another is picked. */
export const dim = (hover: number | null, i: number) => (hover === null || hover === i ? 1 : 0.55);
