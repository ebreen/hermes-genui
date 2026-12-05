// treemap, and a heatmap when the board gives each part a signed change: tile size from the weight (or the absolute
// move), colour green for up and red for down, deeper for the bigger move, the sign kept in every label. A tile too
// small for its words keeps a tooltip (the hover card, and a native title), so nothing is unreadable.
import { type ChartSpec } from "./chartData";
import { treemapLayout } from "./statLayout";
import { dim, StatFigure, useStatFrame } from "./StatFrame";

export function Treemap({ spec }: { spec: ChartSpec }) {
  const frame = useStatFrame(spec, (W) => {
    const t = treemapLayout(spec, W);
    return { ...t, n: t.tiles.length,
      locate: (x: number, y: number) => {
        const k = t.tiles.findIndex((tile) => x >= tile.x - 1 && x <= tile.x + tile.w + 1 && y >= tile.y - 1 && y <= tile.y + tile.h + 1);
        return k < 0 ? null : k;
      },
      tip: (k: number) => {
        const tile = t.tiles[k];
        if (!tile) return null;
        return { x: tile.x + tile.w / 2, y: tile.y + 6, title: tile.label, rows: [
          ...(t.heat && tile.changeText ? [{ colour: tile.change !== null && tile.change < 0 ? "var(--hb-bad)" : "var(--hb-good)", name: "Change", value: tile.changeText }] : []),
          ...(tile.weightText ? [{ colour: "var(--hb-accent)", name: spec.series[0]?.name ?? "Size", value: tile.weightText }] : []),
          { colour: "var(--hb-line-strong)", name: "Share", value: `${Math.round(tile.share * 1000) / 10}%` }],
          note: tile.showLabel ? undefined : "Too small to label on the map" };
      } };
  });
  const t = frame.m;
  if (!t.tiles.length) return null;
  return (
    <StatFigure spec={spec} fallback={t.heat ? "Heatmap" : "Treemap"} frame={frame} height={t.H}
      label={`${spec.title ?? (t.heat ? "Heatmap" : "Treemap")}: ${t.tiles.length} parts${t.heat ? ", coloured by change" : ""}`}
      legend={t.heat ? (
        <div className="hb-legend">
          <span className="hb-legend-item"><i className="hb-legend-dot" style={{ background: "var(--hb-good)" }} />Up</span>
          <span className="hb-legend-item"><i className="hb-legend-dot" style={{ background: "var(--hb-bad)" }} />Down</span>
        </div>) : undefined}
      note={t.heat ? <div className="hb-chart-axis-note">{spec.sizeBy === "move" ? "Tile size = size of the move" : "Tile size = weight"} · deeper colour = bigger move</div> : undefined}>
      <g>
        {t.tiles.map((tile, k) => (
          <g key={tile.i} opacity={dim(frame.hover, k)}>
            <rect className="hb-treemap-tile" x={tile.x} y={tile.y} width={tile.w} height={tile.h} rx={3} fill={tile.fill}
              stroke={frame.hover === k ? "var(--hb-ink)" : "none"} strokeWidth={2}><title>{tile.tip}</title></rect>
            {tile.showLabel && <text className="hb-treemap-label" x={tile.x + 7} y={tile.y + 17}>{tile.text}</text>}
            {tile.showSecond && <text className="hb-treemap-value" x={tile.x + 7} y={tile.y + 33}>{tile.second}</text>}
          </g>
        ))}
      </g>
    </StatFigure>
  );
}
