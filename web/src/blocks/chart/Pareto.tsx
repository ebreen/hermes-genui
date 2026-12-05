// pareto: the vital few. Bars largest first on a count axis (the value written on each bar), the running share as a
// line on a 0-100% axis at the right.
import { fmt, type ChartSpec } from "./chartData";
import { paretoLayout } from "./statLayout";
import { TICK_GAP } from "./layout";
import { dim, StatFigure, useStatFrame } from "./StatFrame";

export function Pareto({ spec }: { spec: ChartSpec }) {
  const frame = useStatFrame(spec, (W) => {
    const p = paretoLayout(spec, W);
    const unit = spec.series[0]?.unit ?? spec.unit;
    return { ...p, n: p.items.length,
      locate: (x: number, y: number) => {
        if (y < p.top - 14 || y > p.H || x < p.left || x > p.right) return null;
        return Math.min(p.items.length - 1, Math.max(0, Math.floor((x - p.left) / p.slot)));
      },
      tip: (i: number) => {
        const d = p.items[i];
        return d ? { x: d.x, y: d.barTop, title: d.label, rows: [{ colour: "var(--hb-accent)", name: spec.series[0]?.name ?? "Count", value: fmt(d.v, unit) }],
          note: `${Math.round(d.share * 100)}% of the total · ${Math.round(d.cum * 100)}% cumulative` } : null;
      } };
  });
  const p = frame.m;
  const line = p.items.map((d) => `${d.x},${d.cumY}`).join(" ");
  return (
    <StatFigure spec={spec} fallback="Pareto" frame={frame} height={p.H}
      label={`${spec.title ?? "Pareto"}: ${p.items.map((d) => `${d.label} ${d.valueLabel}`).join(", ")}; the first ${p.items.length ? p.items.findIndex((d) => d.cum >= 0.8) + 1 : 0} make 80%`}>
      <g aria-hidden="true">
        {p.ticks.map((t) => (
          <g key={t}>
            <line x1={p.left} x2={p.right} y1={p.yAt(t)} y2={p.yAt(t)} className="hb-chart-rule" />
            <text x={p.left - TICK_GAP} y={p.yAt(t) + 4} textAnchor="end" className="hb-chart-tick">{fmt(t, spec.unit)}</text>
          </g>
        ))}
        {p.cumTicks.map((c) => (
          <text key={c} x={p.right + TICK_GAP} y={p.cumAt(c) + 4} className="hb-chart-tick">{`${Math.round(c * 100)}%`}</text>
        ))}
        {p.items.map((d, i) => (
          <g key={i} opacity={dim(frame.hover, i)}>
            <rect className="hb-pareto-bar" x={d.x - d.w / 2} y={d.barTop} width={d.w} height={Math.max(p.base - d.barTop, 0)} rx={3} fill="var(--hb-accent)">
              <title>{`${d.label}: ${d.valueLabel} · ${Math.round(d.cum * 100)}% cumulative`}</title>
            </rect>
            <text className="hb-chart-value" x={d.x} y={d.barTop - 5} textAnchor="middle">{d.valueLabel}</text>
            {d.shown && <text className="hb-chart-axis" x={d.x} y={p.base + 17} textAnchor="middle">{d.text}</text>}
          </g>
        ))}
        <polyline className="hb-pareto-cum" points={line} fill="none" stroke="var(--hb-ink-2)" strokeWidth={2} strokeLinejoin="round" />
        {p.items.map((d, i) => <circle key={i} className="hb-pareto-dot" cx={d.x} cy={d.cumY} r={3.5} fill="var(--hb-surface)" stroke="var(--hb-ink-2)" strokeWidth={2} />)}
      </g>
    </StatFigure>
  );
}
