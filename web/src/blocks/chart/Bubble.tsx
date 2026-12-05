// bubble: a scatter with a third number as the bubble's size. Both axes are drawn, the bubbles are named, and the scale
// is padded inward by the largest radius so none crosses an edge. series[0] is y, series[1] (optional) the size.
import { fmt, seriesName, type ChartSpec } from "./chartData";
import { bubbleLayout } from "./statLayout";
import { TICK_GAP } from "./layout";
import { textWidth } from "./geometry";
import { dim, StatFigure, useStatFrame } from "./StatFrame";

export function Bubble({ spec }: { spec: ChartSpec }) {
  const frame = useStatFrame(spec, (W) => {
    const b = bubbleLayout(spec, W);
    const yUnit = spec.series[0]?.unit ?? spec.unit;
    return { ...b, n: b.dots.length,
      locate: (x: number, y: number) => {
        // Under the pointer: the topmost bubble wins (drawn big-to-small, so the smallest one covering the point; a
        // tie goes to the later one). Otherwise the nearest edge within reach.
        let best = -1, bestR = Infinity, reach = Infinity;
        b.dots.forEach((d, k) => {
          const away = Math.hypot(d.cx - x, d.cy - y) - d.r;
          if (away <= 0) { if (d.r <= bestR) [best, bestR, reach] = [k, d.r, -Infinity]; }
          else if (away <= 10 && reach !== -Infinity && away < reach) [best, reach] = [k, away];
        });
        return best < 0 ? null : best;
      },
      tip: (k: number) => {
        const d = b.dots[k];
        if (!d) return null;
        return { x: d.cx, y: d.cy - d.r, title: d.name ?? `Point ${d.i + 1}`, rows: [
          ...(b.numericX ? [{ colour: "var(--hb-line-strong)", name: spec.xLabel ?? "x", value: fmt(d.x) }] : []),
          { colour: "var(--hb-accent)", name: seriesName(spec.series, 0), value: fmt(d.y, yUnit) },
          ...(d.size !== null ? [{ colour: "var(--hb-accent)", name: spec.series[1] ? seriesName(spec.series, 1) : "Size", value: fmt(d.size, spec.series[1]?.unit) }] : [])] };
      } };
  });
  const b = frame.m;
  const yUnit = spec.series[0]?.unit ?? spec.unit;
  const order = b.dots.map((_, k) => k).sort((p, q) => b.dots[q].r - b.dots[p].r || p - q);   // big first, so small ones sit on top
  const yName = spec.yLabel ?? spec.series[0]?.name;
  return (
    <StatFigure spec={spec} fallback="Bubble" frame={frame} height={b.H}
      label={`${spec.title ?? "Bubble"}: ${b.dots.length} points${spec.series[1] ? `, bubble size is ${seriesName(spec.series, 1)}` : ""}`}
      note={spec.series[1] ? <div className="hb-chart-axis-note">Bubble size = {seriesName(spec.series, 1)}</div> : undefined}>
      <g aria-hidden="true">
        {b.yTicks.map((t) => (
          <g key={t.v}>
            <line x1={b.left} x2={b.right} y1={t.y} y2={t.y} className="hb-chart-rule" />
            <text x={b.left - TICK_GAP} y={t.y + 4} textAnchor="end" className="hb-chart-tick">{t.text}</text>
          </g>
        ))}
        <line x1={b.left} x2={b.right} y1={b.base} y2={b.base} className="hb-chart-rule-strong" />
        {b.xTicks.map((t, k) => <text key={k} x={t.x} y={b.base + 17} textAnchor="middle" className="hb-chart-axis">{t.text}</text>)}
        {yName && <text x={b.left} y={b.top - 8} className="hb-chart-axis">{yName}</text>}
        {spec.xLabel && <text x={b.right} y={b.H - 2} textAnchor="end" className="hb-chart-axis">{spec.xLabel}</text>}
        {order.map((k) => { const d = b.dots[k]; return (
          <circle key={d.i} className="hb-bubble-dot" cx={d.cx} cy={d.cy} r={d.r} fill="var(--hb-accent)" fillOpacity={0.35}
            stroke="var(--hb-accent)" strokeWidth={2} opacity={dim(frame.hover, k)}>
            <title>{`${d.name ?? `Point ${d.i + 1}`}: ${fmt(d.y, yUnit)}${d.size !== null ? ` · size ${fmt(d.size)}` : ""}`}</title>
          </circle>
        ); })}
        {b.dots.map((d) => {
          if (!d.showName || !d.name) return null;
          const fitsRight = d.cx + d.r + 4 + textWidth(d.name) <= b.W;
          return <text key={d.i} className="hb-bubble-name hb-chart-axis hb-chart-halo" x={fitsRight ? d.cx + d.r + 4 : d.cx - d.r - 4}
            y={d.cy + 4} textAnchor={fitsRight ? "start" : "end"}>{d.name}</text>;
        })}
      </g>
    </StatFigure>
  );
}
