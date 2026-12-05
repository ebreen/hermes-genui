// funnel: ordered stages, each bar as wide as its count and centred, with each step's conversion at the right.
import { fmt, type ChartSpec } from "./chartData";
import { funnelLayout } from "./statLayout";
import { dim, StatFigure, useStatFrame } from "./StatFrame";

export function Funnel({ spec }: { spec: ChartSpec }) {
  const frame = useStatFrame(spec, (W) => {
    const f = funnelLayout(spec, W);
    const unit = spec.series[0]?.unit ?? spec.unit;
    return { ...f, n: f.rows.length, vertical: true,
      locate: (_x: number, y: number) => {
        const k = Math.floor((y - 4) / f.rowH);
        return k >= 0 && k < f.rows.length ? k : null;
      },
      tip: (i: number) => {
        const r = f.rows[i];
        if (!r) return null;
        const note = [r.conv === null ? "" : `${r.conv}% of the stage before`, r.ofFirst === null || i === 0 ? "" : `${Math.round(r.ofFirst * 1000) / 10}% of the first`]
          .filter(Boolean).join(" · ");
        return { x: r.x + r.w / 2, y: r.y, title: r.label, rows: [{ colour: "var(--hb-accent)", name: spec.series[0]?.name ?? "Count", value: fmt(r.v, unit) }],
          note: note || undefined };
      } };
  });
  const f = frame.m;
  return (
    <StatFigure spec={spec} fallback="Funnel" frame={frame} height={f.H}
      label={`${spec.title ?? "Funnel"}: ${f.rows.map((r) => `${r.label} ${r.valueText}`).join(", ")}`}>
      <g aria-hidden="true">
        {f.rows.map((r, i) => (
          <g key={i} opacity={dim(frame.hover, i)}>
            <text className="hb-chart-axis hb-funnel-label" x={0} y={r.y + f.barH / 2 + 4}>{r.text}</text>
            <rect className="hb-funnel-bar" x={r.x} y={r.y} width={r.w} height={f.barH} rx={4} fill="var(--hb-accent)"><title>{r.label}: {r.valueText}</title></rect>
            <text className={r.inside ? "hb-funnel-value hb-funnel-in" : "hb-funnel-value hb-funnel-out"} y={r.y + f.barH / 2 + 4.5}
              x={r.inside ? r.x + r.w / 2 : r.x + r.w + 6} textAnchor={r.inside ? "middle" : "start"}
              fill={r.inside ? "var(--hb-on-accent)" : "var(--hb-ink)"}>{r.valueText}</text>
            <text className="hb-chart-axis hb-funnel-conv" x={f.convX} y={r.y + f.barH / 2 + 4} textAnchor="end">{r.conv === null ? "" : `${r.conv}%`}</text>
          </g>
        ))}
      </g>
    </StatFigure>
  );
}
