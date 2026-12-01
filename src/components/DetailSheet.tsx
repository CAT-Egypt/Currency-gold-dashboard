import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { ArrowDownRight, ArrowUpRight, BellPlus, Check, History, Minus, Share2, X } from "lucide-react";
import type { HistoricalSeries, Instrument, PricePoint, Quote } from "../types";
import { formatNumericDate, formatNumericDateTime, formatRate, formatShortTime, formatTime } from "../lib/format";
import { buildLookbackReadings } from "../lib/history";
import PriceChart from "./PriceChart";
import { formatLookbackPercent } from "./LookbackGrid";

interface DetailSheetProps {
  instrument: Instrument;
  quote?: Quote;
  history: PricePoint[];
  goldIntraday: PricePoint[];
  historical?: HistoricalSeries;
  historyLoading: boolean;
  referenceTime: number;
  precise: boolean;
  use24Hour: boolean;
  onClose: () => void;
  onCreateAlert: (instrument: Instrument) => void;
  onToast: (message: string) => void;
}

export default function DetailSheet({
  instrument,
  quote,
  history,
  goldIntraday,
  historical,
  historyLoading,
  referenceTime,
  precise,
  use24Hour,
  onClose,
  onCreateAlert,
  onToast,
}: DetailSheetProps) {
  const isGold = instrument.id === "xau-usd";
  const weekPoints = useMemo(() => {
    const weekStart = referenceTime - 7 * 24 * 60 * 60 * 1000;
    const dailyWeekStart = Date.parse(`${new Date(weekStart).toISOString().slice(0, 10)}T00:00:00Z`);
    const hourly = (historical?.points ?? []).filter((point) => point.t >= weekStart - 3 * 60 * 60 * 1000 && point.t <= referenceTime + 60 * 60 * 1000);
    const daily = (historical?.daily ?? []).filter((point) => point.t >= dailyWeekStart && point.t <= referenceTime + 24 * 60 * 60 * 1000);
    const hourlyCoversWeek = hourly.length > 1 && hourly[0].t <= referenceTime - 5 * 24 * 60 * 60 * 1000;
    return hourlyCoversWeek ? hourly : daily.length > 1 ? daily : hourly;
  }, [historical, referenceTime]);
  const [range, setRange] = useState<"session" | "day" | "week">(weekPoints.length > 1 ? "week" : isGold && goldIntraday.length > 1 ? "day" : "session");
  const [shared, setShared] = useState(false);
  const points = range === "week" ? weekPoints : range === "day" && isGold ? goldIntraday : history;
  const readings = buildLookbackReadings(historical, quote?.value ?? null, referenceTime, isGold);
  const formatValue = (value: number) => formatRate(value, instrument, precise);
  const formatPointTime = (timestamp: number) =>
    range !== "session"
      ? new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", hour12: !use24Hour }).format(timestamp)
      : formatShortTime(timestamp, use24Hour);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  const stats = useMemo(() => {
    if (!points.length) return { high: null, low: null };
    const values = points.map((point) => point.value);
    return { high: Math.max(...values), low: Math.min(...values) };
  }, [points]);

  const share = async () => {
    if (!quote) return;
    const text = `${instrument.base}/${instrument.quote}: ${formatRate(quote.value, instrument, precise)} ${instrument.quote} per ${instrument.unitLabel.replace("1 ", "")} · ${quote.provider} · ${formatTime(quote.asOf, use24Hour)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `${instrument.base}/${instrument.quote} on Parity`, text });
      } else {
        await navigator.clipboard.writeText(text);
        setShared(true);
        onToast("Quote copied to clipboard");
        window.setTimeout(() => setShared(false), 1800);
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      onToast("Sharing is unavailable in this browser");
    }
  };

  return (
    <motion.div className="sheet-layer" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.button className="sheet-backdrop" aria-label="Close details" onClick={onClose} />
      <motion.section
        className="detail-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-title"
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", damping: 30, stiffness: 320 }}
        drag="y"
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.6 }}
        onDragEnd={(_, info) => {
          if (info.offset.y > 110 || info.velocity.y > 650) onClose();
        }}
      >
        <div className="sheet-handle" />
        <header className="sheet-header">
          <div className="sheet-instrument" style={{ "--accent": instrument.accent, "--accent-rgb": instrument.accentRgb } as React.CSSProperties}>
            <span className="currency-token">{instrument.base === "XAU" ? "Au" : instrument.base.slice(0, 2)}</span>
            <div>
              <span>{instrument.base} / {instrument.quote}</span>
              <h2 id="detail-title">{instrument.name}</h2>
            </div>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Close details" autoFocus><X size={20} /></button>
        </header>

        <div className="sheet-scroll">
          <section className="detail-quote" style={{ "--accent": instrument.accent, "--accent-rgb": instrument.accentRgb } as React.CSSProperties}>
            <div>
              <span>{instrument.unitLabel} equals</span>
              <strong>{formatRate(quote?.value, instrument, precise)} <small>{instrument.quote}</small></strong>
            </div>
            <div className="detail-actions">
              <button className="icon-button" onClick={share} disabled={!quote} aria-label="Share quote">
                {shared ? <Check size={18} /> : <Share2 size={18} />}
              </button>
              <button className="alert-action" onClick={() => onCreateAlert(instrument)}>
                <BellPlus size={17} /> Set alert
              </button>
            </div>
          </section>

          <div className="range-row">
            <div className="segmented-control" aria-label="Chart period">
              {weekPoints.length > 1 && <button className={range === "week" ? "active" : ""} onClick={() => setRange("week")}>7 days</button>}
              {isGold && goldIntraday.length > 1 && (
                <button className={range === "day" ? "active" : ""} onClick={() => setRange("day")}>Intraday</button>
              )}
              <button className={range === "session" ? "active" : ""} onClick={() => setRange("session")}>Live log</button>
            </div>
            <span>{range === "week" ? "Historical observations" : range === "day" ? "5-minute source samples" : "Saved on this device"}</span>
          </div>

          <PriceChart
            points={points}
            color={instrument.accent}
            formatValue={formatValue}
            formatTime={formatPointTime}
            emptyTitle={range === "week" ? "Seven-day history unavailable" : range === "day" ? "Intraday history unavailable" : "Your live log has started"}
            emptyDetail={range === "session" ? "Parity adds one real point after every successful minute refresh." : "The current quote remains available. Historical data will retry automatically."}
          />

          <section className="history-detail-table">
            <div className="history-detail-title"><History size={16} /><div><strong>Four-point pattern</strong><span>Current quote compared with each past observation</span></div></div>
            {readings.map((reading) => {
              const DirectionIcon = reading.direction === "up" ? ArrowUpRight : reading.direction === "down" ? ArrowDownRight : Minus;
              const observed = reading.actualTime
                ? reading.granularity === "daily"
                  ? formatNumericDate(reading.actualTime)
                  : formatNumericDateTime(reading.actualTime, use24Hour)
                : `${formatNumericDate(reading.targetTime)} · ${historyLoading && !historical ? "Syncing" : "No observation"}`;
              return (
                <div className="history-detail-row" key={reading.key} title={`Target time: ${formatNumericDateTime(reading.targetTime, use24Hour)}${reading.provider ? ` · ${reading.provider}` : ""}`}>
                  <div><strong>{reading.label}</strong><span>{observed}{reading.actualTime ? ` · ${reading.granularity}` : ""}</span></div>
                  <strong>{reading.value === null ? "—" : formatRate(reading.value, instrument, precise)} <small>{reading.value === null ? "" : instrument.quote}</small></strong>
                  <span className={`history-delta history-${reading.direction}`}><DirectionIcon size={13} />{formatLookbackPercent(reading.changePct)}</span>
                </div>
              );
            })}
            <p>Nearest real observations within a strict time window. Daily references are used only for day and week lookbacks; two-hour readings always require intraday data.</p>
          </section>

          <div className="detail-stat-grid">
            <div><span>Previous check</span><strong>{formatRate(quote?.previousValue, instrument, precise)}</strong></div>
            <div><span>Period high</span><strong>{formatRate(stats.high, instrument, precise)}</strong></div>
            <div><span>Period low</span><strong>{formatRate(stats.low, instrument, precise)}</strong></div>
            <div><span>Saved samples</span><strong>{history.length}</strong></div>
          </div>

          <section className="info-panel">
            <span className="eyebrow">About this quote</span>
            <p>{instrument.description}</p>
            {quote?.note && <div className="calculation-note">{quote.note}</div>}
            <dl className="source-list">
              <div><dt>Provider</dt><dd>{quote?.provider ?? "Connecting"}</dd></div>
              <div><dt>Source timestamp</dt><dd>{formatTime(quote?.asOf, use24Hour)}</dd></div>
              <div><dt>Last received</dt><dd>{formatTime(quote?.fetchedAt, use24Hour)}</dd></div>
              <div><dt>Data state</dt><dd className="capitalize">{quote?.state ?? "unavailable"}</dd></div>
            </dl>
          </section>

          <section className="quick-equivalents">
            <span className="eyebrow">Quick equivalents</span>
            {[1, 10, 100, 1000].map((amount) => (
              <div key={amount}>
                <span>{amount.toLocaleString()} {instrument.base}{isGold ? " oz" : ""}</span>
                <strong>{quote ? formatRate(amount * quote.value, instrument, precise) : "—"} {instrument.quote}</strong>
              </div>
            ))}
          </section>
          <p className="disclaimer">Indicative reference data only. Bank, card, dealer and exchange quotes may include spreads or fees.</p>
        </div>
      </motion.section>
    </motion.div>
  );
}
