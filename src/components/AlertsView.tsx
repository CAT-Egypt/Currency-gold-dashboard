import { useEffect, useMemo, useState, type Dispatch, type FormEvent, type SetStateAction } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDown, ArrowUp, Bell, BellRing, Clock3, Trash2 } from "lucide-react";
import { INSTRUMENTS, INSTRUMENT_MAP } from "../data/instruments";
import { formatAmount, formatRate, relativeTime } from "../lib/format";
import { getNotifyPermission, requestNotifyPermission, sendNotifications, type NotifyPermission } from "../lib/notify";
import type { ActivityEvent, AlertDirection, AlertRule, InstrumentId, Quote } from "../types";

interface AlertsViewProps {
  quotes: Partial<Record<InstrumentId, Quote>>;
  alerts: AlertRule[];
  setAlerts: Dispatch<SetStateAction<AlertRule[]>>;
  events: ActivityEvent[];
  requestedInstrument: InstrumentId;
  onRequestedInstrument: (id: InstrumentId) => void;
  onToast: (message: string) => void;
  now: number;
}

export default function AlertsView({
  quotes,
  alerts,
  setAlerts,
  events,
  requestedInstrument,
  onRequestedInstrument,
  onToast,
  now,
}: AlertsViewProps) {
  const [direction, setDirection] = useState<AlertDirection>("above");
  const [target, setTarget] = useState("");
  const [notificationState, setNotificationState] = useState<NotifyPermission>("prompt");

  useEffect(() => {
    void getNotifyPermission().then(setNotificationState).catch(() => setNotificationState("unsupported"));
  }, []);
  const instrument = INSTRUMENT_MAP[requestedInstrument];
  const quote = quotes[requestedInstrument];
  const numericTarget = Number(target);
  const validTarget = target.trim() !== "" && Number.isFinite(numericTarget) && numericTarget > 0;
  const targetOnWrongSide = Boolean(
    validTarget && quote && ((direction === "above" && numericTarget <= quote.value) || (direction === "below" && numericTarget >= quote.value)),
  );

  useEffect(() => {
    const current = quotes[requestedInstrument]?.value;
    if (current) setTarget(current.toFixed(INSTRUMENT_MAP[requestedInstrument].decimals));
    // Only reset the draft when the user chooses another instrument.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedInstrument]);

  const sortedAlerts = useMemo(() => [...alerts].sort((a, b) => b.createdAt - a.createdAt), [alerts]);

  const addAlert = (event: FormEvent) => {
    event.preventDefault();
    if (!validTarget || targetOnWrongSide || !quote) return;
    const rule: AlertRule = {
      id: typeof crypto.randomUUID === "function" ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
      instrumentId: requestedInstrument,
      direction,
      target: numericTarget,
      enabled: true,
      triggered: false,
      createdAt: Date.now(),
    };
    setAlerts((previous) => [rule, ...previous]);
    onToast(`${instrument.base}/${instrument.quote} alert created`);
    setTarget(quote.value.toFixed(instrument.decimals));
  };

  const enableNotifications = async () => {
    try {
      const permission = await requestNotifyPermission();
      setNotificationState(permission);
      if (permission === "granted") onToast("Notifications enabled");
      else if (permission === "denied") onToast("Notifications are off. Turn them on in iPhone Settings > Parity > Notifications.");
      else onToast("Notification permission was not granted");
    } catch {
      onToast("Notifications aren't supported here");
    }
  };

  const sendTestNotification = async () => {
    try {
      await sendNotifications([{ title: "Parity test notification", body: "Price alerts will look like this." }], 5);
      onToast("Test sent. Go to the Home Screen to see it in 5 seconds.");
    } catch {
      onToast("Couldn't send the test notification");
    }
  };

  return (
    <motion.div className="view alerts-view" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
      <header className="view-heading">
        <span className="eyebrow">Price watch</span>
        <h1>Let the rate<br />come to you.</h1>
        <p>Create a threshold and Parity checks it against every newly received quote. Rules stay on this device.</p>
      </header>

      <form className="alert-composer" onSubmit={addAlert} style={{ "--accent": instrument.accent, "--accent-rgb": instrument.accentRgb } as React.CSSProperties}>
        <div className="composer-title"><BellRing size={18} /><strong>New price alert</strong></div>
        <div className="instrument-picker alert-instrument-picker">
          {INSTRUMENTS.map((item) => (
            <button
              type="button"
              key={item.id}
              className={item.id === requestedInstrument ? "active" : ""}
              onClick={() => onRequestedInstrument(item.id)}
            >{item.base}/{item.quote}</button>
          ))}
        </div>
        <div className="alert-condition-row">
          <div className="segmented-control direction-control">
            <button type="button" className={direction === "above" ? "active" : ""} onClick={() => setDirection("above")}><ArrowUp size={15} /> Above</button>
            <button type="button" className={direction === "below" ? "active" : ""} onClick={() => setDirection("below")}><ArrowDown size={15} /> Below</button>
          </div>
          <label className="target-input">
            <input
              aria-label="Target price"
              inputMode="decimal"
              value={target}
              placeholder="Target"
              onChange={(event) => {
                if (/^\d*\.?\d*$/.test(event.target.value)) setTarget(event.target.value);
              }}
            />
            <span>{instrument.quote}</span>
          </label>
        </div>
        <div className="alert-current-row">
          <span>Current {instrument.base}/{instrument.quote}</span>
          <strong>{formatRate(quote?.value, instrument)} {instrument.quote}</strong>
        </div>
        {targetOnWrongSide && (
          <p className="field-error">Choose a value {direction === "above" ? "higher" : "lower"} than the current rate so the alert can catch a future move.</p>
        )}
        <button className="primary-button" type="submit" disabled={!validTarget || targetOnWrongSide || !quote}>Create alert</button>
      </form>

      <div className="notification-banner">
        <div className="notification-icon"><Bell size={18} /></div>
        <div>
          <strong>{notificationState === "granted" ? "Device notifications on" : "Get notified on this device"}</strong>
          <p>{notificationState === "granted"
            ? "Alerts are checked while Parity is open and also appear in your activity log."
            : notificationState === "denied"
              ? "Notifications are off. Turn them on in Settings > Parity > Notifications."
              : "In-app alerts always work. Allow notifications to get a banner too."}</p>
        </div>
        {notificationState === "prompt" && <button onClick={enableNotifications}>Enable</button>}
        {notificationState === "granted" && <button onClick={sendTestNotification}>Test</button>}
      </div>

      <section className="watchlist-section">
        <div className="section-title-row"><div><span className="eyebrow">Your rules</span><h2>Watchlist · {alerts.length}</h2></div></div>
        <AnimatePresence initial={false} mode="popLayout">
          {sortedAlerts.map((alert) => {
            const item = INSTRUMENT_MAP[alert.instrumentId];
            const current = quotes[alert.instrumentId]?.value;
            const distance = current
              ? (alert.direction === "above" ? ((alert.target - current) / current) * 100 : ((current - alert.target) / current) * 100)
              : null;
            return (
              <motion.article
                layout
                key={alert.id}
                className={`watch-card ${alert.enabled ? "" : "watch-disabled"}`}
                initial={{ opacity: 0, scale: 0.96, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.92, x: 40 }}
                style={{ "--accent": item.accent, "--accent-rgb": item.accentRgb } as React.CSSProperties}
              >
                <div className="watch-card-top">
                  <div><strong>{item.base}/{item.quote}</strong><span>{alert.direction === "above" ? "Moves above" : "Moves below"}</span></div>
                  <button
                    role="switch"
                    aria-checked={alert.enabled}
                    aria-label={`${alert.enabled ? "Disable" : "Enable"} ${item.base}/${item.quote} alert`}
                    className={`toggle ${alert.enabled ? "on" : ""}`}
                    onClick={() => setAlerts((previous) => previous.map((rule) => rule.id === alert.id ? { ...rule, enabled: !rule.enabled, triggered: false } : rule))}
                  ><span /></button>
                </div>
                <div className="watch-target">{formatRate(alert.target, item, true)} <small>{item.quote}</small></div>
                <div className="watch-card-bottom">
                  <span>{alert.triggered ? "Threshold reached" : distance === null ? "Waiting for quote" : `${formatAmount(Math.abs(distance), 2)}% ${distance >= 0 ? "away" : "past threshold"}`}</span>
                  <button aria-label={`Delete ${item.base}/${item.quote} alert`} onClick={() => {
                    setAlerts((previous) => previous.filter((rule) => rule.id !== alert.id));
                    onToast("Alert deleted");
                  }}><Trash2 size={16} /></button>
                </div>
              </motion.article>
            );
          })}
        </AnimatePresence>
        {!alerts.length && <div className="empty-watchlist"><Bell size={22} /><strong>No price watches yet</strong><p>Use the composer above to choose a pair and a future threshold.</p></div>}
      </section>

      {events.length > 0 && (
        <section className="activity-section">
          <div className="section-title-row"><div><span className="eyebrow">On this device</span><h2>Alert activity</h2></div></div>
          {events.slice(0, 12).map((event) => (
            <div className="activity-row" key={event.id}>
              <span className="activity-dot" />
              <div><strong>{event.title}</strong><p>{event.detail}</p></div>
              <span><Clock3 size={12} />{relativeTime(event.createdAt, now)}</span>
            </div>
          ))}
        </section>
      )}
      <p className="disclaimer">Alerts run while Parity is open or running in the background on your device. This app does not claim server-side push monitoring.</p>
    </motion.div>
  );
}
