import { motion } from "framer-motion";
import { ArrowDownRight, ArrowUpRight, ChevronRight, Minus } from "lucide-react";
import type { HistoricalSeries, Instrument, PricePoint, Quote } from "../types";
import { formatRate, formatShortTime } from "../lib/format";
import { MiniChart } from "./PriceChart";
import LookbackGrid from "./LookbackGrid";

interface RateCardProps {
  instrument: Instrument;
  quote?: Quote;
  history: PricePoint[];
  goldIntraday?: PricePoint[];
  historical?: HistoricalSeries;
  historyLoading: boolean;
  referenceTime: number;
  precise: boolean;
  use24Hour: boolean;
  onSelect: () => void;
  index: number;
}

export default function RateCard({
  instrument,
  quote,
  history,
  goldIntraday = [],
  historical,
  historyLoading,
  referenceTime,
  precise,
  use24Hour,
  onSelect,
  index,
}: RateCardProps) {
  const isGold = instrument.id === "xau-usd";
  const chartPoints = isGold && goldIntraday.length > 1 ? goldIntraday : history;
  let change = quote?.change ?? null;
  let changePct = quote?.changePct ?? null;
  let changeLabel = "last check";
  if (isGold && goldIntraday.length > 1 && quote) {
    const baseline = goldIntraday[0].value;
    change = quote.value - baseline;
    changePct = baseline ? (change / baseline) * 100 : 0;
    changeLabel = "intraday";
  }
  const direction = change === null || Math.abs(change) < Number.EPSILON ? "flat" : change > 0 ? "up" : "down";
  const ChangeIcon = direction === "up" ? ArrowUpRight : direction === "down" ? ArrowDownRight : Minus;

  return (
    <motion.button
      type="button"
      className="rate-card"
      style={{ "--accent": instrument.accent, "--accent-rgb": instrument.accentRgb } as React.CSSProperties}
      onClick={onSelect}
      initial={{ opacity: 0, y: 28, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay: 0.2 + index * 0.075, duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      whileTap={{ scale: 0.992 }}
      aria-label={`Open ${instrument.name} details`}
    >
      <span className="rate-card-glow" />
      <div className="rate-card-head">
        <div className="instrument-identity">
          <span className="currency-token">{instrument.base === "XAU" ? "Au" : instrument.base.slice(0, 2)}</span>
          <div>
            <div className="pair-label">
              <span>{instrument.base}</span>
              <i>/</i>
              <span>{instrument.quote}</span>
            </div>
            <p>{instrument.shortName}</p>
          </div>
        </div>
        <div className={`quote-state state-${quote?.state ?? "unavailable"}`}>
          <span />
          {quote?.state === "live" ? "Live" : quote?.state === "stale" ? "Provider cached" : quote?.state === "cached" ? "Saved" : "Waiting"}
        </div>
      </div>

      <div className="rate-card-value-row">
        <div className="rate-value-block">
          <span className="unit-label">{instrument.unitLabel}</span>
          <div className={`rate-number ${quote ? "" : "number-loading"}`}>
            {quote ? formatRate(quote.value, instrument, precise) : "····"}
            <small>{instrument.quote}</small>
          </div>
        </div>
        <MiniChart points={chartPoints} color={instrument.accent} />
      </div>

      <LookbackGrid
        instrument={instrument}
        series={historical}
        currentValue={quote?.value ?? null}
        referenceTime={referenceTime}
        historyLoading={historyLoading}
      />

      <div className="rate-card-foot">
        <div className={`rate-change change-${direction}`}>
          <ChangeIcon size={14} strokeWidth={2.2} />
          <strong>
            {change === null ? "Baseline set" : `${change > 0 ? "+" : ""}${formatRate(change, instrument, true)}`}
          </strong>
          <span>
            {changePct !== null && `${changePct > 0 ? "+" : ""}${changePct.toFixed(direction === "flat" ? 2 : 3)}% · `}{changeLabel}
          </span>
        </div>
        <div className="rate-source">
          <span>{quote ? `${quote.provider} · ${formatShortTime(quote.fetchedAt, use24Hour)}` : "Connecting"}</span>
          <ChevronRight size={16} />
        </div>
      </div>
    </motion.button>
  );
}
