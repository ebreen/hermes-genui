// gauge: one value on a half-circle scale against an optional target, with the scale's low end on the left and its
// high end on the right. Bands (poor / fair / good) are drawn only when the board gives them, in theme tones.
import { fmt, type ChartSpec } from "./chartData";
import { gaugeLayout } from "./statLayout";
import { StatFigure, useStatFrame } from "./StatFrame";
import type { Tip } from "./ChartTip";

export function Gauge({ spec }: { spec: ChartSpec }) {
  const frame = useStatFrame(spec, (W) => {
    const g = gaugeLayout(spec, W);
    const hit = g.value !== null && g.target !== undefined && g.value >= g.target;
    const tone = hit ? "var(--hb-good)" : "var(--hb-accent)";
    const where = (v: number): [number, number] => g.pt(g.t(v));
    const scale = `${fmt(g.min, spec.unit)} to ${fmt(g.max, spec.unit)}`;
    const gap = g.value !== null && g.target !== undefined
      ? (hit ? `${fmt(g.value - g.target, spec.unit)} past the target` : `${fmt(g.target - g.value, spec.unit)} short of the target`) : undefined;
    const tips: (Tip | null)[] = [];
    if (g.value !== null) {
      const [x, y] = where(g.value);
      tips.push({ x, y, title: spec.title ?? "Gauge", rows: [
        { colour: tone, name: "Value", value: fmt(g.value, spec.unit) },
        ...(g.target !== undefined ? [{ colour: "var(--hb-ink)", name: "Target", value: fmt(g.target, spec.unit) }] : []),
        { colour: "var(--hb-line-strong)", name: "Scale", value: scale }], note: gap });
    }
    if (g.target !== undefined) {
      const [x, y] = where(g.target);
      tips.push({ x, y, title: "Target", rows: [{ colour: "var(--hb-ink)", name: "Target", value: fmt(g.target, spec.unit) },
        ...(g.value !== null ? [{ colour: tone, name: "Value", value: fmt(g.value, spec.unit) }] : [])], note: gap });
    }
    const locate = (x: number, y: number) => {
      if (g.target !== undefined) {
        const [tx, ty] = where(g.target);
        if (Math.hypot(tx - x, ty - y) <= 14 && g.value !== null) return 1;
      }
      return g.value !== null && y <= g.cy + 16 && Math.hypot(x - g.cx, y - g.cy) <= g.R + g.sw / 2 + 6 ? 0 : null;
    };
    return { ...g, n: tips.length, locate, tip: (i: number) => tips[i] ?? null, tone };
  });
  const g = frame.m;
  const [targetA, targetB] = g.target === undefined ? [null, null] : [g.pt(g.t(g.target), g.R - g.sw / 2 - 3), g.pt(g.t(g.target), g.R + g.sw / 2 + 3)];
  return (
    <StatFigure spec={spec} fallback="Gauge" frame={frame} height={g.H} label={label(spec, g.value, g.min, g.max, g.target)}>
      <g aria-hidden="true">
        <path className="hb-gauge-track" d={g.arc(0, 1)} stroke="var(--hb-line)" fill="none" strokeWidth={g.sw} strokeLinecap="round" />
        {g.bands.map((b, i) => (
          <path key={i} className="hb-gauge-band" d={g.arc(b.from, b.to)} stroke={b.tone} strokeOpacity={0.3} fill="none" strokeWidth={g.sw} />
        ))}
        {g.value !== null && g.t(g.value) > 0 && (
          <path className="hb-gauge-value" d={g.arc(0, g.t(g.value))} stroke={g.tone} fill="none" strokeWidth={g.sw}
            strokeLinecap="round" opacity={frame.hover === 0 || frame.hover === null ? 1 : 0.7} />
        )}
        {targetA && targetB && (
          <line className="hb-gauge-target" x1={targetA[0]} y1={targetA[1]} x2={targetB[0]} y2={targetB[1]} stroke="var(--hb-ink)"
            strokeWidth={3} strokeLinecap="round" />
        )}
        <text className="hb-gauge-big" x={g.cx} y={g.cy - 4} textAnchor="middle" style={{ fontSize: g.bigSize }}>
          {g.value === null ? "–" : fmt(g.value, spec.unit)}
        </text>
        {g.target !== undefined && <text className="hb-gauge-sub" x={g.cx} y={g.cy + 14} textAnchor="middle">target {fmt(g.target, spec.unit)}</text>}
        <text className="hb-gauge-min hb-chart-axis" x={g.minLabel.x} y={g.minLabel.y} textAnchor={g.minLabel.anchor}>{g.minLabel.text}</text>
        <text className="hb-gauge-max hb-chart-axis" x={g.maxLabel.x} y={g.maxLabel.y} textAnchor={g.maxLabel.anchor}>{g.maxLabel.text}</text>
      </g>
    </StatFigure>
  );
}

function label(spec: ChartSpec, value: number | null, min: number, max: number, target?: number): string {
  const v = value === null ? "no value" : fmt(value, spec.unit);
  return `${spec.title || "Gauge"}: ${v} on a scale ${fmt(min, spec.unit)} to ${fmt(max, spec.unit)}${target !== undefined ? `, target ${fmt(target, spec.unit)}` : ""}`;
}
