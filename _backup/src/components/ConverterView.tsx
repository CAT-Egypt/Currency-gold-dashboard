import type { Dispatch, SetStateAction } from "react";
import { motion } from "framer-motion";
import { ArrowDown, ArrowUpDown, Info } from "lucide-react";
import { INSTRUMENTS, INSTRUMENT_MAP } from "../data/instruments";
import { formatAmount, formatRate, formatTime } from "../lib/format";
import type { ConverterState, InstrumentId, Quote } from "../types";

interface ConverterViewProps {
  quotes: Partial<Record<InstrumentId, Quote>>;
  value: ConverterState;
  onChange: Dispatch<SetStateAction<ConverterState>>;
  precise: boolean;
  use24Hour: boolean;
}

export default function ConverterView({ quotes, value, onChange, precise, use24Hour }: ConverterViewProps) {
  const instrument = INSTRUMENT_MAP[value.instrumentId];
  const quote = quotes[value.instrumentId];
  const amount = Number(value.amount);
  const valid = value.amount.trim() !== "" && Number.isFinite(amount) && amount >= 0;
  const result = valid && quote ? (value.reversed ? amount / quote.value : amount * quote.value) : null;
  const from = value.reversed ? instrument.quote : instrument.base;
  const to = value.reversed ? instrument.base : instrument.quote;
  const tableAmounts = value.reversed || instrument.kind === "currency" ? [1, 10, 100, 1000, 10000] : [0.1, 0.5, 1, 5, 10];
  const resultDigits = value.reversed ? (instrument.kind === "metal" ? 8 : 6) : precise ? instrument.decimals + 2 : instrument.decimals;

  return (
    <motion.div className="view converter-view" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
      <header className="view-heading">
        <span className="eyebrow">Live calculator</span>
        <h1>Convert with<br />the current rate.</h1>
        <p>Two-way amounts use the same quote shown on your dashboard. No spreads or fees are added.</p>
      </header>

      <div className="instrument-picker horizontal-picker" aria-label="Instrument">
        {INSTRUMENTS.map((item) => (
          <button
            key={item.id}
            className={item.id === value.instrumentId ? "active" : ""}
            style={{ "--accent": item.accent, "--accent-rgb": item.accentRgb } as React.CSSProperties}
            onClick={() => onChange((previous) => ({ ...previous, instrumentId: item.id }))}
          >
            <span>{item.base}</span><i>/</i><span>{item.quote}</span>
          </button>
        ))}
      </div>

      <section className="converter-card" style={{ "--accent": instrument.accent, "--accent-rgb": instrument.accentRgb } as React.CSSProperties}>
        <div className="converter-input-block">
          <label htmlFor="convert-amount">You convert</label>
          <div className="converter-input-row">
            <input
              id="convert-amount"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0.00"
              value={value.amount}
              onChange={(event) => {
                if (/^\d*\.?\d*$/.test(event.target.value)) onChange((previous) => ({ ...previous, amount: event.target.value }));
              }}
            />
            <span>{from}{!value.reversed && instrument.kind === "metal" ? " · oz" : ""}</span>
          </div>
          {!valid && value.amount && <p className="field-error">Enter a valid, non-negative amount.</p>}
        </div>

        <div className="converter-divider">
          <span />
          <button
            className="swap-button"
            onClick={() => onChange((previous) => ({ ...previous, reversed: !previous.reversed }))}
            aria-label={`Swap to convert ${to} to ${from}`}
          ><ArrowUpDown size={19} /></button>
          <span />
        </div>

        <div className="converter-result-block">
          <label>You receive</label>
          <div className="converter-result">
            <strong>{result === null ? "—" : formatAmount(result, resultDigits)}</strong>
            <span>{to}{value.reversed && instrument.kind === "metal" ? " · oz" : ""}</span>
          </div>
          <p>{quote ? `1 ${instrument.base} = ${formatRate(quote.value, instrument, precise)} ${instrument.quote}` : "Waiting for a live quote"}</p>
        </div>
      </section>

      <div className="quick-amounts">
        <span>Quick amount</span>
        <div>
          {(value.reversed ? [10, 100, 500, 1000] : instrument.quickAmounts).map((quick) => (
            <button key={quick} className={Number(value.amount) === quick ? "active" : ""} onClick={() => onChange((previous) => ({ ...previous, amount: String(quick) }))}>
              {quick.toLocaleString()}
            </button>
          ))}
        </div>
      </div>

      <section className="conversion-table">
        <div className="section-title-row">
          <div><span className="eyebrow">Reference table</span><h2>{from} to {to}</h2></div>
          <ArrowDown size={18} />
        </div>
        {tableAmounts.map((tableAmount) => {
          const converted = quote ? (value.reversed ? tableAmount / quote.value : tableAmount * quote.value) : null;
          return (
            <div className="conversion-row" key={tableAmount}>
              <span>{tableAmount.toLocaleString()} {from}</span>
              <strong>{converted === null ? "—" : formatAmount(converted, resultDigits)} <small>{to}</small></strong>
            </div>
          );
        })}
      </section>

      <div className="inline-notice">
        <Info size={17} />
        <p>Mid-market estimate from {quote?.provider ?? "your provider"}, received {formatTime(quote?.fetchedAt, use24Hour)}. Actual transfer and bullion prices can differ.</p>
      </div>
    </motion.div>
  );
}
