import { ArrowDownRight, ArrowUpRight, Minus, TrendingDown, TrendingUp, Activity } from "lucide-react";
import { buildLookbackReadings } from "../lib/history";
import { formatNumericDate, formatNumericDateTime, formatRate } from "../lib/format";
import type { HistoricalSeries, Instrument, TrendDirection } from "../types";

interface LookbackGridProps {
  instrument: Instrument;
  series?: HistoricalSeries;
  currentValue: number | null;
  referenceTime: number;
  historyLoading: boolean;
}

function DirectionIcon({ direction, size = 11 }: { direction: TrendDirection; size?: number }) {
  if (direction === "up") return <ArrowUpRight size={size} />;
  if (direction === "down") return <ArrowDownRight size={size} />;
  return <Minus size={size} />;
}

export function formatLookbackPercent(value: number | null): string {
  if (value === null) return "N/A";
  if (Math.abs(value) < 0.0005) return "0.00%";
  const digits = Math.abs(value) < 0.1 ? 3 : 2;
  return `${value > 0 ? "+" : ""}${value.toFixed(digits)}%`;
}

export default function LookbackGrid({ instrument, series, currentValue, referenceTime, historyLoading }: LookbackGridProps) {
  const readings = buildLookbackReadings(series, currentValue, referenceTime, instrument.kind === "metal");
  const available = readings.filter((reading) => reading.value !== null);
  const rising = available.filter((reading) => reading.direction === "up").length;
  const falling = available.filter((reading) => reading.direction === "down").length;
  const week = readings.find((reading) => reading.key === "week");
  const isSyncing = historyLoading && !series;
  const trendDirection = week && week.direction !== "unavailable"
    ? week.direction
    : rising > falling
      ? "up"
      : falling > rising
        ? "down"
        : "flat";
  const TrendIcon = trendDirection === "up" ? TrendingUp : trendDirection === "down" ? TrendingDown : Activity;
  const summary = isSyncing
    ? "Syncing real history…"
    : week?.changePct !== null && week?.changePct !== undefined
      ? `7D ${week.direction === "up" ? "rising" : week.direction === "down" ? "falling" : "flat"} · ${formatLookbackPercent(week.changePct)}`
      : available.length
        ? `${rising} rising · ${falling} falling · ${available.length - rising - falling} flat`
        : "History unavailable";

  return (
    <section className="lookback-block" aria-label={`${instrument.base}/${instrument.quote} historical comparisons`}>
      <div className="lookback-heading">
        <span>Past readings</span>
        <small>Now vs then</small>
      </div>
      <div className="lookback-grid">
        {readings.map((reading) => (
          <div
            className={`lookback-cell lookback-${reading.direction}`}
            key={reading.key}
            title={reading.actualTime && reading.value !== null
              ? `${reading.granularity === "daily" ? "Daily reference" : "Nearest hourly observation"}: ${formatNumericDateTime(reading.actualTime, true)} · ${reading.provider}`
              : `No real observation available for ${formatNumericDate(reading.targetTime)}`}
          >
            <span>{reading.label}</span>
            <time dateTime={new Date(reading.actualTime ?? reading.targetTime).toISOString()}>
              {formatNumericDate(reading.actualTime ?? reading.targetTime)}
            </time>
            <strong>{isSyncing ? "···" : reading.value === null ? "—" : formatRate(reading.value, instrument)}</strong>
            <small>
              <DirectionIcon direction={reading.direction} />
              {isSyncing ? "WAIT" : formatLookbackPercent(reading.changePct)}
            </small>
          </div>
        ))}
      </div>
      <div className={`trend-summary trend-${trendDirection}`}>
        <TrendIcon size={13} />
        <span>{summary}</span>
        {series && <small>{series.provider}</small>}
      </div>
    </section>
  );
}
