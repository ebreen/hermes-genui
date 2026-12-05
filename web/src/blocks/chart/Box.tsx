// box plot: median, quartiles and whiskers per group, from each series' raw values (one series per group), against
// a value scale on the left.
import { fmt, type ChartSpec } from "./chartData";
import { boxLayout } from "./statLayout";
import { TICK_GAP } from "./layout";
import { dim, StatFigure, useStatFrame } from "./StatFrame";

export function Box({ spec }: { spec: ChartSpec }) {
  const frame = useStatFrame(spec, (W) => {
    const b = boxLayout(spec, W);
    const unit = spec.series[0]?.unit ?? spec.unit;
    const slot = (b.right - b.left) / Math.max(b.groups.length, 1);
    return { ...b, n: b.groups.length,
      locate: (x: number, y: number) => (y < b.top - 8 || y > b.H || x < b.left || x > b.right ? null
        : Math.min(b.groups.length - 1, Math.max(0, Math.floor((x - b.left) / slot)))),
      tip: (i: number) => {
        const g = b.groups[i];
        return g ? { x: g.x, y: b.yAt(g.max), title: g.label, note: `${g.n} value${g.n === 1 ? "" : "s"}`, rows: [
          { colour: "var(--hb-line-strong)", name: "Max", value: fmt(g.max, unit) },
          { colour: "var(--hb-accent)", name: "Upper quartile", value: fmt(g.q3, unit) },
          { colour: "var(--hb-accent)", name: "Median", value: fmt(g.med, unit) },
          { colour: "var(--hb-accent)", name: "Lower quartile", value: fmt(g.q1, unit) },
          { colour: "var(--hb-line-strong)", name: "Min", value: fmt(g.min, unit) }] } : null;
      } };
  });
  const b = frame.m;
  if (!b.groups.length) return null;
  const meds = b.groups.map((g) => g.med).sort((x, y) => x - y);
  return (
    <StatFigure spec={spec} fallback="Box plot" frame={frame} height={b.H}
      label={`${spec.title ?? "Box plot"} across ${b.groups.length} group${b.groups.length === 1 ? "" : "s"}: ${b.groups.map((g) => `${g.label} median ${fmt(g.med, spec.unit)}`).join(", ")}`}
      note={b.groups.length > 1 ? <div className="hb-chart-axis-note">middle line = median · box = middle half · whiskers = lowest and highest (median of medians {fmt((meds[Math.floor((meds.length - 1) / 2)] + meds[Math.ceil((meds.length - 1) / 2)]) / 2, spec.unit)})</div>
        : <div className="hb-chart-axis-note">middle line = median · box = middle half · whiskers = lowest and highest</div>}>
      <g aria-hidden="true">
        {b.ticks.map((t) => (
          <g key={t}>
            <line x1={b.left} x2={b.right} y1={b.yAt(t)} y2={b.yAt(t)} className="hb-chart-rule" />
            <text x={b.left - TICK_GAP} y={b.yAt(t) + 4} textAnchor="end" className="hb-chart-tick">{fmt(t, spec.unit)}</text>
          </g>
        ))}
        {b.groups.map((g, i) => (
          <g key={i} opacity={dim(frame.hover, i)}>
            <line className="hb-box-whisker" x1={g.x} x2={g.x} y1={b.yAt(g.min)} y2={b.yAt(g.max)} stroke="var(--hb-ink-2)" strokeWidth={1.5} />
            <line x1={g.x - g.w * 0.25} x2={g.x + g.w * 0.25} y1={b.yAt(g.max)} y2={b.yAt(g.max)} stroke="var(--hb-ink-2)" strokeWidth={1.5} />
            <line x1={g.x - g.w * 0.25} x2={g.x + g.w * 0.25} y1={b.yAt(g.min)} y2={b.yAt(g.min)} stroke="var(--hb-ink-2)" strokeWidth={1.5} />
            <rect className="hb-box-box" x={g.x - g.w / 2} y={b.yAt(g.q3)} width={g.w} height={Math.max(2, b.yAt(g.q1) - b.yAt(g.q3))} rx={3}
              fill="var(--hb-accent-soft)" stroke="var(--hb-accent)" strokeWidth={2} />
            <line className="hb-box-median" x1={g.x - g.w / 2} x2={g.x + g.w / 2} y1={b.yAt(g.med)} y2={b.yAt(g.med)} stroke="var(--hb-accent)" strokeWidth={3} strokeLinecap="round" />
            <text className="hb-chart-value hb-chart-halo" x={g.x + g.w / 2 + 5} y={b.yAt(g.med) + 4}>{fmt(g.med, spec.unit)}</text>
            <text className="hb-chart-axis" x={g.x} y={b.base + 19} textAnchor="middle">{g.label}</text>
          </g>
        ))}
      </g>
    </StatFigure>
  );
}
