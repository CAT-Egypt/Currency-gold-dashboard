import { useId, useMemo, useState } from "react";
import type { PricePoint } from "../types";

interface PriceChartProps {
  points: PricePoint[];
  color: string;
  height?: number;
  interactive?: boolean;
  formatValue: (value: number) => string;
  formatTime: (timestamp: number) => string;
  emptyTitle?: string;
  emptyDetail?: string;
}

interface ChartPoint extends PricePoint {
  x: number;
  y: number;
}

export function MiniChart({ points, color }: { points: PricePoint[]; color: string }) {
  const id = useId().replace(/:/g, "");
  if (points.length < 2) {
    return (
      <div className="mini-empty" aria-label="One live sample collected">
        <span style={{ backgroundColor: color }} />
        <small>First reading</small>
      </div>
    );
  }
  const visible = points.slice(-30);
  const values = visible.map((point) => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || Math.max(Math.abs(max) * 0.0001, 0.0001);
  const path = visible
    .map((point, index) => {
      const x = (index / (visible.length - 1)) * 108 + 1;
      const y = 34 - ((point.value - min) / range) * 28;
      return `${index === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");
  const area = `${path} L109,38 L1,38 Z`;
  return (
    <svg className="mini-chart" viewBox="0 0 110 40" role="img" aria-label="Recent real price samples">
      <defs>
        <linearGradient id={`mini-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.28" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#mini-${id})`} />
      <path d={path} fill="none" stroke={color} strokeWidth="1.7" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export default function PriceChart({
  points,
  color,
  height = 230,
  interactive = true,
  formatValue,
  formatTime,
  emptyTitle = "Building your live history",
  emptyDetail = "A trend line appears after the next successful refresh.",
}: PriceChartProps) {
  const gradientId = useId().replace(/:/g, "");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const width = 640;
  const top = 22;
  const bottom = 202;
  const left = 18;
  const right = 622;

  const chart = useMemo(() => {
    if (points.length < 2) return null;
    const values = points.map((point) => point.value);
    const rawMin = Math.min(...values);
    const rawMax = Math.max(...values);
    const padding = Math.max((rawMax - rawMin) * 0.12, Math.abs(rawMax) * 0.00005, 0.00001);
    const min = rawMin - padding;
    const max = rawMax + padding;
    const start = points[0].t;
    const end = points[points.length - 1].t;
    const timeRange = Math.max(end - start, 1);
    const chartPoints: ChartPoint[] = points.map((point) => ({
      ...point,
      x: left + ((point.t - start) / timeRange) * (right - left),
      y: bottom - ((point.value - min) / (max - min)) * (bottom - top),
    }));
    const path = chartPoints
      .map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(2)},${point.y.toFixed(2)}`)
      .join(" ");
    return {
      chartPoints,
      path,
      area: `${path} L${right},${bottom} L${left},${bottom} Z`,
      rawMin,
      rawMax,
      first: points[0],
      last: points[points.length - 1],
    };
  }, [points]);

  if (!chart) {
    return (
      <div className="chart-empty" style={{ minHeight: height }}>
        <div className="sample-orbit" style={{ borderColor: `${color}40` }}>
          <span style={{ backgroundColor: color }} />
        </div>
        <strong>{emptyTitle}</strong>
        <p>{emptyDetail}</p>
      </div>
    );
  }

  const active = activeIndex === null ? null : chart.chartPoints[activeIndex];
  const change = chart.last.value - chart.first.value;
  const changePct = chart.first.value ? (change / chart.first.value) * 100 : 0;

  const inspect = (clientX: number, target: SVGSVGElement) => {
    if (!interactive) return;
    const bounds = target.getBoundingClientRect();
    const x = ((clientX - bounds.left) / bounds.width) * width;
    let nearest = 0;
    let distance = Number.POSITIVE_INFINITY;
    chart.chartPoints.forEach((point, index) => {
      const nextDistance = Math.abs(point.x - x);
      if (nextDistance < distance) {
        nearest = index;
        distance = nextDistance;
      }
    });
    setActiveIndex(nearest);
  };

  return (
    <div className="price-chart" style={{ minHeight: height }}>
      <div className="chart-summary">
        <div>
          <span>Period move</span>
          <strong style={{ color: change >= 0 ? color : "#FF9A8E" }}>
            {change >= 0 ? "+" : ""}{formatValue(change)} · {changePct >= 0 ? "+" : ""}{changePct.toFixed(2)}%
          </strong>
        </div>
        <div className="chart-range-labels">
          <span>High {formatValue(chart.rawMax)}</span>
          <span>Low {formatValue(chart.rawMin)}</span>
        </div>
      </div>
      <div className="chart-canvas">
        <svg
          viewBox={`0 0 ${width} 220`}
          role="img"
          aria-label={`Price chart from ${formatTime(chart.first.t)} to ${formatTime(chart.last.t)}`}
          onPointerMove={(event) => inspect(event.clientX, event.currentTarget)}
          onPointerDown={(event) => inspect(event.clientX, event.currentTarget)}
          onPointerLeave={() => setActiveIndex(null)}
        >
          <defs>
            <linearGradient id={`area-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={color} stopOpacity="0.24" />
              <stop offset="1" stopColor={color} stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0.25, 0.5, 0.75].map((position) => (
            <line
              key={position}
              x1={left}
              x2={right}
              y1={top + (bottom - top) * position}
              y2={top + (bottom - top) * position}
              className="chart-grid-line"
            />
          ))}
          <path d={chart.area} fill={`url(#area-${gradientId})`} />
          <path d={chart.path} fill="none" stroke={color} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
          {active && (
            <g>
              <line x1={active.x} x2={active.x} y1={top} y2={bottom} stroke={color} strokeOpacity="0.35" strokeDasharray="3 5" />
              <circle cx={active.x} cy={active.y} r="8" fill={color} fillOpacity="0.16" />
              <circle cx={active.x} cy={active.y} r="3.5" fill={color} />
            </g>
          )}
          {!active && (
            <circle cx={chart.chartPoints[chart.chartPoints.length - 1].x} cy={chart.chartPoints[chart.chartPoints.length - 1].y} r="3.5" fill={color} />
          )}
        </svg>
        {active && (
          <div
            className="chart-tooltip"
            style={{ left: `${Math.min(82, Math.max(18, (active.x / width) * 100))}%`, borderColor: `${color}55` }}
          >
            <strong>{formatValue(active.value)}</strong>
            <span>{formatTime(active.t)}</span>
          </div>
        )}
      </div>
      <div className="chart-axis">
        <span>{formatTime(chart.first.t)}</span>
        <span>{points.length} real samples</span>
        <span>{formatTime(chart.last.t)}</span>
      </div>
    </div>
  );
}
