// bullet: a thin actual-vs-target strip per row on one shared scale (so rows compare), the value and its target
// written at the right. Qualitative bands behind the track are drawn only when the board gives them.
import { fmt, type ChartSpec } from "./chartData";
import { bulletLayout } from "./statLayout";
import { dim, StatFigure, useStatFrame } from "./StatFrame";

export function Bullet({ spec }: { spec: ChartSpec }) {
  const frame = useStatFrame(spec, (W) => {
    const b = bulletLayout(spec, W);
    const unit = spec.series[0]?.unit ?? spec.unit;
    return { ...b, n: b.rows.length, vertical: true,
      locate: (_x: number, y: number) => {
        const k = Math.floor((y - 4) / b.rowH);
        return k >= 0 && k < b.rows.length ? k : null;
      },
      tip: (i: number) => {
        const r = b.rows[i];
        if (!r) return null;
        const gap = r.value !== null && r.target !== null
          ? r.hit ? `${fmt(r.value - r.target, unit)} past the target` : `${fmt(r.target - r.value, unit)} short of the target` : undefined;
        return { x: r.x + Math.max(r.barW, 4), y: r.y + 4, title: r.label, note: gap, rows: [
          { colour: r.hit ? "var(--hb-good)" : "var(--hb-accent)", name: spec.series[0]?.name ?? "Actual", value: r.value === null ? "–" : fmt(r.value, unit) },
          ...(r.target !== null ? [{ colour: "var(--hb-ink)", name: spec.series[1]?.name ?? "Target", value: fmt(r.target, unit) }] : [])] };
      } };
  });
  const b = frame.m;
  return (
    <StatFigure spec={spec} fallback="Bullet" frame={frame} height={b.H}
      label={`${spec.title ?? "Bullet"}: ${b.rows.map((r) => `${r.label} ${r.valueText}`).join(", ")}`}>
      <g aria-hidden="true">
        {b.ticks.map((t, k) => (
          <g key={k}>
            <line x1={t.x} x2={t.x} y1={4} y2={b.axisY - 8} className="hb-chart-rule" />
            <text x={t.x} y={b.axisY + 6} textAnchor="middle" className="hb-chart-tick">{t.text}</text>
          </g>
        ))}
        {b.rows.map((r, i) => (
          <g key={i} opacity={dim(frame.hover, i)}>
            <text className="hb-chart-axis hb-bullet-label" x={0} y={r.y + 18}>{r.text}</text>
            <rect className="hb-bullet-track" x={b.x0} y={r.y + 6} width={b.x1 - b.x0} height={18} rx={3} fill="var(--hb-well)" />
            {b.bands.map((band, k) => (
              <rect key={k} className="hb-bullet-band" x={band.from} y={r.y + 6} width={band.to - band.from} height={18}
                fill="var(--hb-ink)" fillOpacity={0.05 + 0.05 * (k + 1)} />
            ))}
            {r.value !== null && <rect className="hb-bullet-value" x={b.x0} y={r.y + 11} width={Math.max(r.barW, 0)} height={8} rx={2}
              fill={r.hit ? "var(--hb-good)" : "var(--hb-accent)"} />}
            {r.targetX !== null && <line className="hb-bullet-target" x1={r.targetX} x2={r.targetX} y1={r.y + 3} y2={r.y + 27} stroke="var(--hb-ink)" strokeWidth={3} strokeLinecap="round" />}
            <text className="hb-chart-value hb-bullet-num" x={b.W} y={r.y + 19} textAnchor="end">{r.valueText}</text>
          </g>
        ))}
      </g>
    </StatFigure>
  );
}
