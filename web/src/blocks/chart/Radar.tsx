// radar: several measures for one to three items on shared axes. The web grows with the card; each axis name sits at
// the corner it belongs to; the rings carry the scale.
import { fmt, partColour, seriesName, type ChartSpec } from "./chartData";
import { radarLayout } from "./statLayout";
import { StatFigure, useStatFrame } from "./StatFrame";

/** The first series is the theme's accent, the rest the palette that follows it. */
const tone = (k: number) => (k === 0 ? "var(--hb-accent)" : partColour(k));

export function Radar({ spec }: { spec: ChartSpec }) {
  const series = spec.series.slice(0, 3);
  const frame = useStatFrame(spec, (W) => {
    const r = radarLayout(spec, W);
    return { ...r, n: r.axes.length,
      locate: (x: number, y: number) => {
        if (Math.hypot(x - r.cx, y - r.cy) > r.R + 90) return null;
        let best = 0, near = Infinity;
        r.axes.forEach((a, i) => {
          let d = Math.abs(Math.atan2(y - r.cy, x - r.cx) - Math.atan2(a.y - r.cy, a.x - r.cx));
          if (d > Math.PI) d = 2 * Math.PI - d;
          if (d < near) [best, near] = [i, d];
        });
        return best;
      },
      tip: (i: number) => {
        const a = r.axes[i];
        if (!a) return null;
        const reach = Math.max(...series.map((s) => (typeof s.data[i] === "number" ? (s.data[i] as number) : 0)), 0);
        const [x, y] = r.at(i, r.R * Math.min(1, reach / r.niceMax));
        return { x, y, title: a.label,
          rows: series.map((s, k) => ({ colour: tone(k), name: seriesName(series, k),
            value: typeof s.data[i] === "number" ? fmt(s.data[i] as number, s.unit ?? spec.unit) : "–" })) };
      } };
  });
  const r = frame.m;
  return (
    <StatFigure spec={spec} fallback="Radar" frame={frame} height={r.H}
      label={`${spec.title ?? "Radar"} across ${spec.x.join(", ")}`}
      legend={series.length > 1 ? (
        <div className="hb-legend">
          {series.map((_, k) => <span key={k} className="hb-legend-item"><i className="hb-legend-dot" style={{ background: tone(k) }} />{seriesName(series, k)}</span>)}
        </div>) : undefined}>
      <g aria-hidden="true">
        {r.rings.map((g) => (
          <polygon key={g.f} fill="none" className="hb-chart-rule" strokeWidth={1}
            points={r.axes.map((_, i) => r.at(i, r.R * g.f).join(",")).join(" ")} />
        ))}
        {r.axes.map((a) => <line key={a.i} x1={r.cx} y1={r.cy} x2={a.x} y2={a.y} className="hb-chart-rule" strokeWidth={1} />)}
        {r.rings.map((g) => (
          <text key={g.f} x={r.cx + 4} y={r.cy - r.R * g.f - 3} className="hb-chart-tick hb-chart-halo">{g.label}</text>
        ))}
        {r.polys.map((poly, k) => (
          <g key={k}>
            <polygon className="hb-radar-area" points={poly.points.map((p) => p.join(",")).join(" ")} fill={tone(k)} fillOpacity={0.18}
              stroke={tone(k)} strokeWidth={2} strokeLinejoin="round" />
            {poly.points.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={3.5} fill={tone(k)} stroke="var(--hb-surface)" strokeWidth={1.5} opacity={frame.hover === null || frame.hover === i ? 1 : 0.55} />)}
          </g>
        ))}
        {r.axes.map((a) => (
          <text key={a.i} className="hb-radar-name hb-chart-axis" x={a.lx} y={a.ly} textAnchor={a.anchor}
            style={frame.hover === a.i ? { fill: "var(--hb-ink)", fontWeight: 600 } : undefined}>{a.label}</text>
        ))}
      </g>
    </StatFigure>
  );
}
