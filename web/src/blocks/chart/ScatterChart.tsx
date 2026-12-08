// A scatter: one dot per point on two numeric scales, a colour per group. The x labels are numbers, not names, so the
// drawing carries round values along the bottom as well as up the side, and the title names the two axes ("Price
// against mileage"). Points are read left to right, then top to bottom, which is the order the arrow keys walk.
import { useContext, useMemo, useRef, useState, type PointerEvent } from "react";
import { InInfo } from "../../core/info/context";
import { axisNames, chartScales, fmt, partColour, type ChartSpec } from "./chartData";
import { scatterLayout, scatterTip, TICK_GAP, type Dot, type ScatterLayout } from "./layout";
import { useWidth } from "./useWidth";
import { pickKeys } from "./pick";
import { ChartTip } from "./ChartTip";
import { KIND_WORDS, type Detail } from "./ChartDetail";
import { PointDetail } from "./PointDetail";
import { ChartLegend } from "./Legend";

/** How near the pointer has to be to a dot to pick it, in drawing px. */
const PICK_RADIUS = 28;

export function ScatterChart({ spec }: { spec: ChartSpec }) {
  const plot = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const width = useWidth(plot);
  const [hover, setHover] = useState<number | null>(null);
  const [drill, setDrill] = useState<{ at: number; detail: Detail } | null>(null);
  const inInfo = useContext(InInfo);  // a chart inside details shows its hover values but opens no dialog
  const down = useRef<{ x: number; y: number } | null>(null);
  const scales = useMemo(() => chartScales(spec, null), [spec]);
  const layout = useMemo(() => scatterLayout(spec, width, scales), [spec, width, scales]);
  const tip = useMemo(() => (hover === null || !layout.dots[hover] ? null
    : { ...scatterTip(spec, hover, layout), key: dotKey(layout.dots[hover]) }), [spec, hover, layout]);

  /** Picks the dot nearest the pointer, if one is near enough. The pick is a DOT INDEX, so repeated x values
   *  (and twins drawn at one pixel, where the pointer distance decides) each stay their own datum. */
  function pickAt(e: PointerEvent) {
    const i = nearest(e);
    if (i !== undefined) setHover(i);
  }
  /** The dot near enough to the pointer, null when none is, undefined before the drawing is laid out. */
  function nearest(e: { clientX: number; clientY: number }): number | null | undefined {
    const r = svg.current?.getBoundingClientRect();
    if (!r || !r.width) return undefined;
    const x = ((e.clientX - r.left) / r.width) * layout.W;
    const y = ((e.clientY - r.top) / r.height) * layout.H;
    let best = -1;
    let near = PICK_RADIUS;
    layout.dots.forEach((dot, i) => {
      const away = Math.hypot(dot.cx - x, dot.cy - y);
      if (away <= near) [best, near] = [i, away];
    });
    return best < 0 ? null : best;
  }

  /** One point, read closely: where it sits on each axis, and its own place in the reading order. */
  function detailAt(i: number): Detail {
    const t = scatterTip(spec, i, layout);
    return { datum: t.title, x: dotKey(layout.dots[i]), chartTitle: spec.title, kind: KIND_WORDS.scatter, rows: t.rows,
      note: `Point ${i + 1} of ${layout.dots.length}`, source: spec.source };
  }
  const open = (i: number | null) => i !== null && !inInfo && setDrill({ at: i, detail: detailAt(i) });
  const close = () => {
    setDrill(null);
    svg.current?.focus();  // the dialog hands the keyboard back to the drawing it opened from
  };
  // Losing focus to the dialog is not leaving the dots: the pick must survive open and close.
  const pick = (i: number | null) => { if (i !== null || !drill) setHover(i); };

  return (
    <>
      <figure className="hb-card hb-chart">
        <figcaption className="hb-chart-head">
          <span className="hb-chart-title">{spec.title ?? spec.series[0]?.name ?? "Scatter"}</span>
        </figcaption>
        <div ref={plot} className="hb-chart-plot">
          <svg ref={svg} width="100%" height={layout.H} viewBox={`0 0 ${layout.W} ${layout.H}`} className="hb-chart-svg"
            role="img" aria-label={nameOf(spec, layout)}
            {...pickKeys(layout.dots.length, hover, pick, false, () => open(hover))}
            onPointerDown={(e) => { down.current = { x: e.clientX, y: e.clientY }; pickAt(e); }}
            onPointerMove={(e) => (e.buttons || e.pointerType === "mouse") && pickAt(e)}
            onPointerLeave={() => pick(null)}
            onClick={(e) => {
              // A click that never left its dot drills into it; a scrub does not. The dot is the one under the click,
              // not the pick: a phone sends the leave (which drops the pick) before a tap's click.
              const d = down.current;
              if (d && Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) < 8) {
                const i = nearest(e) ?? null;
                if (i !== null) { setHover(i); open(i); }  // the tapped dot becomes the pick, as a keyboard pick
              }
            }}>
            <Axis spec={spec} layout={layout} />
            {layout.dots.map((dot, i) => (
              <circle key={`${dot.series}-${i}`} cx={dot.cx} cy={dot.cy} r="4" fill={partColour(dot.series)}
                opacity={hover === null || hover === i ? 1 : 0.55} className="hb-chart-dot">
                <title>{dotText(spec, dot)}</title>
              </circle>
            ))}
          </svg>
          <ChartTip tip={tip} />
        </div>
        {spec.series.length > 1 && <ChartLegend series={spec.series} />}
        {spec.source && <div className="hb-chart-source">{spec.source}</div>}
      </figure>
      {drill && <PointDetail detail={drill.detail} onClose={close} />}
    </>
  );
}

/**
 * The scatter's scales: faint lines with round values up the side, and the round values along the bottom. Decorative:
 * the accessible name carries the ranges, since a screen reader can't read `<text>` in an SVG.
 */
function Axis({ spec, layout }: { spec: ChartSpec; layout: ScatterLayout }) {
  return (
    <g aria-hidden="true">
      {layout.yTicks.map((t) => (
        <g key={t}>
          <line x1={layout.left} x2={layout.right} y1={layout.yAt(t)} y2={layout.yAt(t)} className="hb-chart-rule" />
          <text x={layout.left - TICK_GAP} y={layout.yAt(t) + 4} textAnchor="end" className="hb-chart-tick">{fmt(t, spec.unit)}</text>
        </g>
      ))}
      <line x1={layout.left} x2={layout.right} y1={layout.base} y2={layout.base} className="hb-chart-rule" />
      {layout.xTicks.map((t) => (
        <text key={t} x={layout.xAt(t)} y={layout.H - 8} textAnchor="middle" className="hb-chart-axis">{fmt(t)}</text>
      ))}
    </g>
  );
}

/** A dot as the pointer hovers it: "mileage 62, price 1.2, Maruti 800". */
/** What a point's details are keyed by: a labelled point of the first series alone (core/info.py _x_labels says the
 *  same); any other point has no details and no ask. */
function dotKey(dot: Dot): string | undefined {
  return dot.series === 0 ? dot.point.label : undefined;
}

function dotText(spec: ChartSpec, dot: Dot): string {
  const names = axisNames(spec.title);
  const where = `${names.x ?? "x"} ${fmt(dot.x)}, ${names.y ?? "y"} ${fmt(dot.y)}`;
  return dot.point.label ? `${where}, ${dot.point.label}` : where;
}

/**
 * The drawing's accessible name: what it plots and how far the numbers run.
 *   "Price against mileage: mileage 9 to 62, price 1.2 to 24.6, 4 points"
 */
function nameOf(spec: ChartSpec, layout: ScatterLayout): string {
  const title = spec.title ?? "Scatter";
  const dots = layout.dots;
  if (!dots.length) return `${title}: no points with two numbers`;
  const names = axisNames(spec.title);
  const spread = (values: number[]) => {
    const lo = Math.min(...values), hi = Math.max(...values);
    return lo === hi ? fmt(lo) : `${fmt(lo)} to ${fmt(hi)}`;
  };
  const count = `${dots.length} point${dots.length === 1 ? "" : "s"}`;
  return `${title}: ${names.x ?? "x"} ${spread(dots.map((d) => d.x))}, ${names.y ?? "y"} ${spread(dots.map((d) => d.y))}, ${count}`;
}
