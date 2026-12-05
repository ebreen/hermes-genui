// control: a process measure in time order with its centre line and 3-sigma limits — ordinary variation against a
// change worth investigating. Limits are written at the right, x labels along the bottom, and a reading outside a
// limit is marked (a bigger red ring, not colour alone).
import { fmt, type ChartSpec } from "./chartData";
import { controlLayout } from "./statLayout";
import { TICK_GAP } from "./layout";
import { dim, StatFigure, useStatFrame } from "./StatFrame";

export function Control({ spec }: { spec: ChartSpec }) {
  const frame = useStatFrame(spec, (W) => {
    const c = controlLayout(spec, W);
    const unit = spec.series[0]?.unit ?? spec.unit;
    return { ...c, n: c.points.length,
      locate: (x: number, y: number) => {
        if (y < c.top - 10 || y > c.H) return null;
        let best = -1, near = Infinity;
        c.points.forEach((p, k) => { const d = Math.abs(p.x - x); if (d < near) [best, near] = [k, d]; });
        return best < 0 ? null : best;
      },
      tip: (k: number) => {
        const p = c.points[k];
        if (!p) return null;
        return { x: p.x, y: p.y, title: String(spec.x[p.i]), rows: [
          { colour: p.out ? "var(--hb-bad)" : "var(--hb-accent)", name: spec.series[0]?.name ?? "Reading", value: fmt(p.v, unit) }],
          note: p.out ? `${p.out === "above" ? "above the upper" : "below the lower"} limit (${fmt(p.out === "above" ? c.ucl : c.lcl, unit)})`
            : `within the limits (mean ${fmt(c.mean, unit)})` };
      } };
  });
  const c = frame.m;
  const last = spec.x.length - 1;
  const anchor = (i: number) => (i === 0 && last > 0 ? "start" : i === last && last > 0 ? "end" : "middle");
  return (
    <StatFigure spec={spec} fallback="Control chart" frame={frame} height={c.H}
      label={`${spec.title ?? "Control chart"}: mean ${fmt(c.mean, spec.unit)}, ${c.outside} point${c.outside === 1 ? "" : "s"} outside the limits`}
      note={<div className="hb-chart-axis-note">mean {fmt(c.mean, spec.unit)} · UCL {fmt(c.ucl, spec.unit)} · LCL {fmt(c.lcl, spec.unit)}{c.outside > 0 ? ` · ${c.outside} outside` : ""}</div>}>
      <g aria-hidden="true">
        {c.ticks.map((t) => (
          <g key={t}>
            <line x1={c.left} x2={c.right} y1={c.yAt(t)} y2={c.yAt(t)} className="hb-chart-rule" />
            <text x={c.left - TICK_GAP} y={c.yAt(t) + 4} textAnchor="end" className="hb-chart-tick">{fmt(t, spec.unit)}</text>
          </g>
        ))}
        <line className="hb-control-limit" x1={c.left} x2={c.right} y1={c.uclY} y2={c.uclY} stroke="var(--hb-warn)" strokeDasharray="5 4" strokeWidth={1.5} />
        <line className="hb-control-limit" x1={c.left} x2={c.right} y1={c.lclY} y2={c.lclY} stroke="var(--hb-warn)" strokeDasharray="5 4" strokeWidth={1.5} />
        <line className="hb-control-mean" x1={c.left} x2={c.right} y1={c.meanY} y2={c.meanY} stroke="var(--hb-ink-2)" strokeWidth={1.5} />
        {c.limitLabels.map((l) => <text key={l.text} x={c.right + 8} y={l.y + 4} className="hb-chart-tick">{l.text}</text>)}
        <polyline className="hb-control-line" points={c.points.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke="var(--hb-accent)" strokeWidth={2} strokeLinejoin="round" />
        {c.points.map((p, k) => (p.out ? (
          <g key={p.i} opacity={dim(frame.hover, k)}>
            <circle className="hb-control-ring" cx={p.x} cy={p.y} r={10} fill="none" stroke="var(--hb-bad)" strokeWidth={2} />
            <circle className="hb-control-out" cx={p.x} cy={p.y} r={5.5} fill="var(--hb-bad)" stroke="var(--hb-surface)" strokeWidth={1.5} />
          </g>
        ) : (
          <circle key={p.i} className="hb-control-dot" cx={p.x} cy={p.y} r={frame.hover === k ? 5.5 : 3.5} fill="var(--hb-accent)" stroke="var(--hb-surface)" strokeWidth={1.5} />
        )))}
        {c.xLabels.map((i) => <text key={i} x={c.xAt(i)} y={c.base + 19} textAnchor={anchor(i)} className="hb-chart-axis">{String(spec.x[i])}</text>)}
      </g>
    </StatFigure>
  );
}
