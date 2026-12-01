import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { ArrowRight, Check, CloudOff, RefreshCw, ShieldCheck, Wifi } from "lucide-react";
import { INSTRUMENTS, REFRESH_INTERVAL } from "../data/instruments";
import { formatAmount, formatDate, relativeTime } from "../lib/format";
import type { InstrumentId, PersistedMarket, Settings } from "../types";
import RateCard from "./RateCard";

interface DashboardViewProps {
  market: PersistedMarket;
  settings: Settings;
  isRefreshing: boolean;
  error: string | null;
  warnings: string[];
  historyLoading: boolean;
  historyErrors: string[];
  nextRefreshAt: number | null;
  now: number;
  online: boolean;
  onRefresh: () => void;
  onSelect: (id: InstrumentId) => void;
  onConvert: (id: InstrumentId) => void;
}

export default function DashboardView({
  market,
  settings,
  isRefreshing,
  error,
  warnings,
  historyLoading,
  historyErrors,
  nextRefreshAt,
  now,
  online,
  onRefresh,
  onSelect,
  onConvert,
}: DashboardViewProps) {
  const reduceMotion = useReducedMotion();
  const { scrollY } = useScroll();
  const heroScale = useTransform(scrollY, [0, 460], [1, reduceMotion ? 1 : 0.84]);
  const heroY = useTransform(scrollY, [0, 460], [0, reduceMotion ? 0 : -54]);
  const heroOpacity = useTransform(scrollY, [0, 370], [1, reduceMotion ? 1 : 0.15]);
  const heroClip = useTransform(scrollY, [0, 460], ["inset(0% 0% 0% 0% round 0px)", reduceMotion ? "inset(0% 0% 0% 0% round 0px)" : "inset(0% 4% 12% 4% round 32px)"]);
  const secondsLeft = nextRefreshAt && settings.autoRefresh ? Math.max(0, Math.ceil((nextRefreshAt - now) / 1000)) : null;
  const progress = secondsLeft === null ? 0 : Math.min(1, Math.max(0, secondsLeft / (REFRESH_INTERVAL / 1000)));
  const liveCount = Object.values(market.quotes).filter((quote) => quote?.state === "live").length;
  const sampleCount = Object.values(market.history).reduce((sum, points) => sum + points.length, 0);
  const gold = market.quotes["xau-usd"]?.value;
  const allWarnings = [...warnings, ...historyErrors.map((historyError) => `History · ${historyError}`)];

  return (
    <motion.div className="view dashboard-view" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <section className="dashboard-scene">
        <motion.div className="dashboard-hero" style={{ scale: heroScale, y: heroY, opacity: heroOpacity, clipPath: heroClip }}>
          <div className="hero-ambient" aria-hidden="true"><span /><span /><span /></div>
          <header className="app-bar">
            <a className="brand" href="#rates" onClick={(event) => { event.preventDefault(); window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" }); }} aria-label="Parity dashboard home">
              <span className="brand-mark">P</span>
              <span><strong>Parity</strong><small>MARKET DASHBOARD</small></span>
            </a>
            <div className={`connection-pill ${online ? "online" : "offline"}`}>
              {online ? <Wifi size={13} /> : <CloudOff size={13} />}
              <span>{online ? "Connected" : "Offline"}</span>
            </div>
          </header>

          <div className="hero-copy">
            <motion.div className="hero-date" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
              <span className="live-dot" />{formatDate(Date.now())}
            </motion.div>
            <h1 aria-label="Market pulse">
              <span className="headline-mask"><motion.span initial={{ y: "110%" }} animate={{ y: 0 }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}>Market</motion.span></span>
              <span className="headline-mask"><motion.span initial={{ y: "110%" }} animate={{ y: 0 }} transition={{ delay: 0.08, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}>pulse<span className="hero-period">.</span></motion.span></span>
            </h1>
            <motion.p initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.32, duration: 0.5 }}>
              Three currency pairs and gold.<br />Checked every minute, kept in context.
            </motion.p>
          </div>

          <motion.div className="refresh-bar" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.38 }}>
            <div className="refresh-status">
              <span className={`status-icon ${isRefreshing ? "refreshing" : ""}`}>{isRefreshing ? <RefreshCw size={16} className="spin" /> : error ? <CloudOff size={16} /> : <Check size={16} />}</span>
              <div>
                <strong>{isRefreshing ? "Refreshing all markets" : error ? "Showing latest saved data" : market.lastSuccessAt ? `Updated ${relativeTime(market.lastSuccessAt, now)}` : "Connecting to markets"}</strong>
                <span>{!settings.autoRefresh ? "Auto-refresh paused" : isRefreshing ? "Validating source responses" : secondsLeft !== null ? `Next automatic check in ${secondsLeft}s` : "Preparing refresh schedule"}</span>
              </div>
            </div>
            <button className="refresh-ring-button" onClick={onRefresh} disabled={isRefreshing} aria-label="Refresh all rates now">
              <svg viewBox="0 0 44 44" aria-hidden="true">
                <circle cx="22" cy="22" r="18" className="ring-track" />
                <circle cx="22" cy="22" r="18" className="ring-progress" strokeDasharray="113.1" strokeDashoffset={113.1 * (1 - progress)} />
              </svg>
              <RefreshCw size={17} className={isRefreshing ? "spin" : ""} />
            </button>
          </motion.div>
        </motion.div>

        <div className="rates-stack" id="rates">
          <div className="stack-heading"><span>Live reference rates</span><small>{liveCount}/4 live</small></div>
          {error && (
            <motion.div className="error-banner" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }}>
              <CloudOff size={18} /><div><strong>Refresh needs attention</strong><p>{error}</p></div><button onClick={onRefresh}>Retry</button>
            </motion.div>
          )}
          {allWarnings.length > 0 && !error && (
            <details className="warning-details"><summary>Data provider notes <span>{allWarnings.length}</span></summary><p>{allWarnings.join(" · ")}</p></details>
          )}
          {INSTRUMENTS.map((instrument, index) => (
            <RateCard
              key={instrument.id}
              instrument={instrument}
              quote={market.quotes[instrument.id]}
              history={market.history[instrument.id]}
              goldIntraday={market.goldIntraday}
              historical={market.historical[instrument.id]}
              historyLoading={historyLoading}
              referenceTime={market.lastSuccessAt ?? now}
              precise={settings.precise}
              use24Hour={settings.use24Hour}
              onSelect={() => onSelect(instrument.id)}
              index={index}
            />
          ))}
          <motion.p className="stack-hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.75 }}>Tap a rate for its live chart, calculation and alerts.</motion.p>
        </div>
      </section>

      <motion.section
        className="reference-section"
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.15 }}
        variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.09 } } }}
      >
        <motion.div className="section-title-row" variants={{ hidden: { opacity: 0, y: 24 }, visible: { opacity: 1, y: 0 } }}>
          <div><span className="eyebrow">Useful right now</span><h2>Quick reference</h2></div>
          <span className="section-index">01</span>
        </motion.div>
        <div className="reference-list">
          {INSTRUMENTS.map((instrument, index) => {
            const quote = market.quotes[instrument.id];
            const amount = instrument.id === "xau-usd" ? 1 : 100;
            const value = instrument.id === "xau-usd" && gold ? gold / 31.1034768 : quote ? quote.value * amount : null;
            const fromLabel = instrument.id === "xau-usd" ? "1 gram of gold" : `${amount} ${instrument.base}`;
            return (
              <motion.button
                key={instrument.id}
                onClick={() => onConvert(instrument.id)}
                style={{ "--accent": instrument.accent, "--accent-rgb": instrument.accentRgb } as React.CSSProperties}
                variants={{
                  hidden: { opacity: 0, x: index % 2 === 0 ? -70 : 70, rotate: index % 2 === 0 ? -3 : 3, scale: 0.9 },
                  visible: { opacity: 1, x: 0, rotate: 0, scale: 1, transition: { type: "spring", stiffness: 180, damping: 23 } },
                }}
              >
                <span className="reference-dot" />
                <span>{fromLabel}</span>
                <strong>{value === null ? "—" : formatAmount(value, instrument.decimals)} <small>{instrument.quote}</small></strong>
                <ArrowRight size={16} />
              </motion.button>
            );
          })}
        </div>
      </motion.section>

      <motion.section className="health-section" initial={{ opacity: 0, y: 50 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.25 }} transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}>
        <div className="health-card">
          <div className="health-top"><span className="health-shield"><ShieldCheck size={21} /></span><span className="eyebrow">Refresh health</span><span className="health-badge">{online ? "Operational" : "Offline"}</span></div>
          <h2>Real data.<br />Clear provenance.</h2>
          <p>Every quote carries a provider, source timestamp and state. Failed requests never turn into simulated prices.</p>
          <div className="health-stats">
            <div><strong>{liveCount}<span>/4</span></strong><small>Live quotes</small></div>
            <div><strong>{sampleCount}</strong><small>Saved samples</small></div>
            <div><strong>{settings.autoRefresh ? `${secondsLeft ?? "—"}s` : "Off"}</strong><small>Next refresh</small></div>
          </div>
        </div>
      </motion.section>

      <section className="method-section">
        <span className="section-index">02</span>
        <span className="eyebrow">The fine print, made clear</span>
        <h2>A refresh checks the source.<br />It doesn’t invent movement.</h2>
        <p>Gold can change throughout the day. Foreign-exchange providers may publish less frequently, so an unchanged value is a valid result. Your live log records the actual response each minute. The four-point trail compares now with real 2-hour, 1-day, 2-day and 1-week observations; open any card to inspect their exact timestamps.</p>
        <div className="method-tags"><span>60-second checks</span><span>Independent fallbacks</span><span>Local history</span></div>
      </section>
    </motion.div>
  );
}
