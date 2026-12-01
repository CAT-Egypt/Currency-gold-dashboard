import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, X } from "lucide-react";
import AlertsView from "./components/AlertsView";
import BottomNav from "./components/BottomNav";
import ConverterView from "./components/ConverterView";
import DashboardView from "./components/DashboardView";
import DetailSheet from "./components/DetailSheet";
import SettingsView from "./components/SettingsView";
import { DEFAULT_SETTINGS, INSTRUMENTS, INSTRUMENT_MAP } from "./data/instruments";
import { useInstallPrompt } from "./hooks/useInstallPrompt";
import { useMarketData } from "./hooks/useMarketData";
import { usePersistentArray, usePersistentState } from "./hooks/usePersistentState";
import { downloadFile, formatRate, formatTime } from "./lib/format";
import { STORAGE_KEYS } from "./lib/storage";
import { hapticAlert, hapticTap, onNotificationTap, sendNotifications } from "./lib/notify";
import type { ActivityEvent, AlertRule, ConverterState, Instrument, InstrumentId, ViewId } from "./types";

const DEFAULT_CONVERTER: ConverterState = { instrumentId: "usd-egp", amount: "100", reversed: false };

export default function App() {
  const [view, setView] = useState<ViewId>("rates");
  const [selectedId, setSelectedId] = useState<InstrumentId | null>(null);
  const [requestedAlertInstrument, setRequestedAlertInstrument] = useState<InstrumentId>("usd-egp");
  const [settings, setSettings] = usePersistentState(STORAGE_KEYS.settings, DEFAULT_SETTINGS);
  const [alerts, setAlerts] = usePersistentArray<AlertRule>(STORAGE_KEYS.alerts);
  const [events, setEvents] = usePersistentArray<ActivityEvent>(STORAGE_KEYS.activity);
  const [converter, setConverter] = usePersistentState(STORAGE_KEYS.converter, DEFAULT_CONVERTER);
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);
  const [online, setOnline] = useState(navigator.onLine);
  const { canInstall, installed, install } = useInstallPrompt();
  const {
    market,
    isRefreshing,
    error,
    warnings,
    nextRefreshAt,
    now,
    refreshVersion,
    historyLoading,
    historyErrors,
    refresh,
    clearHistory,
  } = useMarketData(settings);
  const alertsRef = useRef(alerts);
  alertsRef.current = alerts;

  const showToast = useCallback((message: string) => {
    setToast({ id: Date.now(), message });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const updateConnection = () => setOnline(navigator.onLine);
    window.addEventListener("online", updateConnection);
    window.addEventListener("offline", updateConnection);
    return () => {
      window.removeEventListener("online", updateConnection);
      window.removeEventListener("offline", updateConnection);
    };
  }, []);

  useEffect(() => {
    if (!refreshVersion) return;
    const triggeredEvents: ActivityEvent[] = [];
    const nextRules = alertsRef.current.map((rule) => {
      const quote = market.quotes[rule.instrumentId];
      if (!quote || quote.state === "cached" || quote.fetchedAt !== market.lastSuccessAt) return rule;
      const condition = rule.direction === "above" ? quote.value >= rule.target : quote.value <= rule.target;
      if (rule.enabled && condition && !rule.triggered) {
        const instrument = INSTRUMENT_MAP[rule.instrumentId];
        triggeredEvents.push({
          id: `${rule.id}-${Date.now()}`,
          type: "alert",
          instrumentId: rule.instrumentId,
          title: `${instrument.base}/${instrument.quote} alert reached`,
          detail: `${formatRate(quote.value, instrument, true)} ${instrument.quote} is ${rule.direction} your ${formatRate(rule.target, instrument, true)} ${instrument.quote} threshold.`,
          createdAt: Date.now(),
        });
        return { ...rule, triggered: true, lastTriggeredAt: Date.now() };
      }
      if (!condition && rule.triggered) return { ...rule, triggered: false };
      return rule;
    });

    if (triggeredEvents.length) {
      setAlerts(nextRules);
      setEvents((previous) => [...triggeredEvents.reverse(), ...previous].slice(0, 60));
      const latest = triggeredEvents[triggeredEvents.length - 1];
      showToast(triggeredEvents.length === 1 ? latest.title : `${triggeredEvents.length} price alerts reached`);
      if (settings.haptics) hapticAlert();
      void sendNotifications(triggeredEvents.map((event) => ({ title: event.title, body: event.detail }))).catch(() => {
        // The in-app alert and activity entry still succeed.
      });
    } else if (nextRules.some((rule, index) => rule !== alertsRef.current[index])) {
      setAlerts(nextRules);
    }
    // This effect intentionally evaluates once per newly completed market refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshVersion]);

  useEffect(
    () =>
      onNotificationTap((target) => {
        if (target === "alerts") {
          setView("alerts");
          setSelectedId(null);
        }
      }),
    [],
  );

  const changeView = (nextView: ViewId) => {
    setView(nextView);
    setSelectedId(null);
    window.scrollTo({ top: 0, behavior: "auto" });
  };

  const manualRefresh = () => {
    if (settings.haptics) hapticTap();
    void refresh();
  };

  const openConverter = (id: InstrumentId) => {
    setConverter((previous) => ({ ...previous, instrumentId: id, reversed: false, amount: id === "xau-usd" ? "1" : "100" }));
    changeView("convert");
  };

  const createAlert = (instrument: Instrument) => {
    setRequestedAlertInstrument(instrument.id);
    changeView("alerts");
  };

  const exportData = (format: "csv" | "json") => {
    const date = new Date().toISOString().slice(0, 10);
    if (format === "csv") {
      const rows = ["series,instrument,sampled_at_utc,value"];
      INSTRUMENTS.forEach((instrument) => {
        market.history[instrument.id].forEach((point) => {
          rows.push(`one-minute-log,${instrument.base}/${instrument.quote},${new Date(point.t).toISOString()},${point.value}`);
        });
        market.historical[instrument.id]?.points.forEach((point) => {
          rows.push(`provider-hourly,${instrument.base}/${instrument.quote},${new Date(point.t).toISOString()},${point.value}`);
        });
        market.historical[instrument.id]?.daily.forEach((point) => {
          rows.push(`provider-daily,${instrument.base}/${instrument.quote},${new Date(point.t).toISOString()},${point.value}`);
        });
      });
      market.goldIntraday.forEach((point) => {
        rows.push(`provider-intraday,XAU/USD,${new Date(point.t).toISOString()},${point.value}`);
      });
      downloadFile(`parity-history-${date}.csv`, rows.join("\n"), "text/csv;charset=utf-8");
      showToast("CSV history exported");
      return;
    }
    const backup = {
      app: "Parity",
      version: 1,
      exportedAt: new Date().toISOString(),
      settings,
      converter,
      alerts,
      activity: events,
      market,
    };
    downloadFile(`parity-backup-${date}.json`, JSON.stringify(backup, null, 2), "application/json");
    showToast("JSON backup exported");
  };

  const shareSnapshot = async () => {
    const lines = INSTRUMENTS.flatMap((instrument) => {
      const quote = market.quotes[instrument.id];
      return quote ? [`${instrument.base}/${instrument.quote}: ${formatRate(quote.value, instrument, settings.precise)} ${instrument.quote} (${quote.provider}, ${formatTime(quote.asOf, settings.use24Hour)})`] : [];
    });
    if (!lines.length) {
      showToast("No quotes are available to share yet");
      return;
    }
    const text = `Parity market snapshot\n${lines.join("\n")}\nIndicative reference data.`;
    try {
      if (navigator.share) await navigator.share({ title: "Parity market snapshot", text });
      else {
        await navigator.clipboard.writeText(text);
        showToast("Market snapshot copied");
      }
    } catch (shareError) {
      if (shareError instanceof Error && shareError.name === "AbortError") return;
      showToast("Sharing is unavailable in this browser");
    }
  };

  const resetAll = () => {
    Object.values(STORAGE_KEYS).forEach((key) => window.localStorage.removeItem(key));
    window.location.reload();
  };

  const installApp = async () => {
    const outcome = await install();
    showToast(outcome === "accepted" ? "Parity added to your device" : outcome === "dismissed" ? "Install dismissed" : "Use your browser’s Add to Home Screen option");
  };

  return (
    <div className="app-root">
      <div className="ambient-canvas" aria-hidden="true"><span className="ambient-one" /><span className="ambient-two" /><div className="ambient-grid" /></div>
      <main className="app-main">
        <AnimatePresence mode="wait" initial={false}>
          {view === "rates" && (
            <DashboardView
              key="rates"
              market={market}
              settings={settings}
              isRefreshing={isRefreshing}
              error={error}
              warnings={warnings}
              historyLoading={historyLoading}
              historyErrors={historyErrors}
              nextRefreshAt={nextRefreshAt}
              now={now}
              online={online}
              onRefresh={manualRefresh}
              onSelect={setSelectedId}
              onConvert={openConverter}
            />
          )}
          {view === "convert" && (
            <ConverterView key="convert" quotes={market.quotes} value={converter} onChange={setConverter} precise={settings.precise} use24Hour={settings.use24Hour} />
          )}
          {view === "alerts" && (
            <AlertsView
              key="alerts"
              quotes={market.quotes}
              alerts={alerts}
              setAlerts={setAlerts}
              events={events}
              requestedInstrument={requestedAlertInstrument}
              onRequestedInstrument={setRequestedAlertInstrument}
              onToast={showToast}
              now={now}
            />
          )}
          {view === "settings" && (
            <SettingsView
              key="settings"
              settings={settings}
              setSettings={setSettings}
              isRefreshing={isRefreshing}
              onRefresh={manualRefresh}
              onExport={exportData}
              onShare={() => void shareSnapshot()}
              onClearHistory={() => { clearHistory(); showToast("Chart history cleared"); }}
              onResetAll={resetAll}
              canInstall={canInstall}
              installed={installed}
              onInstall={() => void installApp()}
            />
          )}
        </AnimatePresence>
      </main>

      <BottomNav active={view} onChange={changeView} alertCount={alerts.filter((alert) => alert.enabled).length} />

      <AnimatePresence>
        {selectedId && (
          <DetailSheet
            key={selectedId}
            instrument={INSTRUMENT_MAP[selectedId]}
            quote={market.quotes[selectedId]}
            history={market.history[selectedId]}
            goldIntraday={market.goldIntraday}
            historical={market.historical[selectedId]}
            historyLoading={historyLoading}
            referenceTime={market.lastSuccessAt ?? now}
            precise={settings.precise}
            use24Hour={settings.use24Hour}
            onClose={() => setSelectedId(null)}
            onCreateAlert={createAlert}
            onToast={showToast}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toast && (
          <motion.div className="toast" role="status" key={toast.id} initial={{ opacity: 0, y: 24, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.97 }}>
            <CheckCircle2 size={18} /><span>{toast.message}</span><button onClick={() => setToast(null)} aria-label="Dismiss notification"><X size={15} /></button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
