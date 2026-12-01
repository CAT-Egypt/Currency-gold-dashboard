import { useEffect, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { motion } from "framer-motion";
import {
  BellRing,
  Check,
  ChevronDown,
  Database,
  Download,
  ExternalLink,
  FileJson,
  FileSpreadsheet,
  Vibrate,
  Info,
  AppWindow,
  RefreshCw,
  RotateCcw,
  Share2,
  Smartphone,
  TimerReset,
  Trash2,
} from "lucide-react";
import type { Settings } from "../types";

interface SettingsViewProps {
  settings: Settings;
  setSettings: Dispatch<SetStateAction<Settings>>;
  isRefreshing: boolean;
  onRefresh: () => void;
  onExport: (format: "csv" | "json") => void;
  onShare: () => void;
  onClearHistory: () => void;
  onResetAll: () => void;
  canInstall: boolean;
  installed: boolean;
  onInstall: () => void;
}

function ToggleRow({ icon, title, detail, checked, onChange }: { icon: ReactNode; title: string; detail: string; checked: boolean; onChange: () => void }) {
  return (
    <div className="setting-row">
      <span className="setting-icon">{icon}</span>
      <div><strong>{title}</strong><p>{detail}</p></div>
      <button role="switch" aria-checked={checked} aria-label={title} className={`toggle ${checked ? "on" : ""}`} onClick={onChange}><span /></button>
    </div>
  );
}

export default function SettingsView({
  settings,
  setSettings,
  isRefreshing,
  onRefresh,
  onExport,
  onShare,
  onClearHistory,
  onResetAll,
  canInstall,
  installed,
  onInstall,
}: SettingsViewProps) {
  const [installHelp, setInstallHelp] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [storageLabel, setStorageLabel] = useState("On this device");

  useEffect(() => {
    void navigator.storage?.estimate().then((estimate) => {
      if (estimate.usage) setStorageLabel(`${Math.max(1, Math.round(estimate.usage / 1024))} KB used locally`);
    });
  }, []);

  const update = (key: keyof Settings) => setSettings((previous) => ({ ...previous, [key]: !previous[key] }));

  return (
    <motion.div className="view settings-view" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
      <header className="view-heading">
        <span className="eyebrow">Your dashboard</span>
        <h1>Set it up.<br />Keep it current.</h1>
        <p>Refresh, display and alert preferences are saved locally and restored when you return.</p>
      </header>

      <section className="settings-group">
        <div className="settings-group-title"><RefreshCw size={16} /><span>Market refresh</span></div>
        <div className="refresh-schedule-card">
          <div className="schedule-orb"><span>60</span><small>seconds</small></div>
          <div><strong>One-minute schedule</strong><p>Both metals and currencies are checked together after each completed refresh.</p></div>
          <span className="fixed-badge">Fixed</span>
        </div>
        <ToggleRow icon={<TimerReset size={18} />} title="Auto-refresh" detail="Fetch all four quotes every 60 seconds" checked={settings.autoRefresh} onChange={() => update("autoRefresh")} />
        <ToggleRow icon={<Smartphone size={18} />} title="Refresh on return" detail="Update if the app was away for a minute or more" checked={settings.refreshOnReturn} onChange={() => update("refreshOnReturn")} />
        <ToggleRow icon={<Vibrate size={18} />} title="Haptic feedback" detail="Vibrate lightly for manual refresh and alerts" checked={settings.haptics} onChange={() => update("haptics")} />
        <button className="secondary-button full-button" onClick={onRefresh} disabled={isRefreshing}><RefreshCw size={16} className={isRefreshing ? "spin" : ""} />{isRefreshing ? "Refreshing markets…" : "Refresh all now"}</button>
      </section>

      <section className="settings-group">
        <div className="settings-group-title"><BellRing size={16} /><span>Display</span></div>
        <ToggleRow icon={<TimerReset size={18} />} title="24-hour time" detail="Use 18:30 instead of 6:30 PM" checked={settings.use24Hour} onChange={() => update("use24Hour")} />
        <ToggleRow icon={<Info size={18} />} title="Extra precision" detail="Show two additional decimal places where useful" checked={settings.precise} onChange={() => update("precise")} />
      </section>

      <section className="settings-group install-group">
        <div className="settings-group-title"><AppWindow size={16} /><span>Mobile app</span></div>
        <div className="install-card">
          <div className="app-icon-large"><span>P</span></div>
          <div><strong>{installed ? "Parity is installed" : "Put Parity on your home screen"}</strong><p>{installed ? "Launch directly from your app library." : "Install the app shell for a full-screen, app-like experience."}</p></div>
          {installed ? <Check size={20} className="success-icon" /> : canInstall ? <button onClick={onInstall}>Install</button> : null}
        </div>
        {!installed && !canInstall && (
          <>
            <button className="text-button" onClick={() => setInstallHelp((open) => !open)}>How to install <ChevronDown size={15} className={installHelp ? "rotate-180" : ""} /></button>
            {installHelp && (
              <motion.div className="install-instructions" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }}>
                <p><strong>iPhone / iPad:</strong> open in Safari, tap Share, then “Add to Home Screen”.</p>
                <p><strong>Android:</strong> open the browser menu and choose “Install app” or “Add to Home screen”.</p>
              </motion.div>
            )}
          </>
        )}
      </section>

      <section className="settings-group">
        <div className="settings-group-title"><Database size={16} /><span>Data & portability</span></div>
        <p className="storage-caption">{storageLabel}. Quotes, samples, rules and preferences never leave this browser except when you export or share them.</p>
        <div className="export-grid">
          <button onClick={() => onExport("csv")}><FileSpreadsheet size={20} /><strong>CSV history</strong><span>All real samples</span><Download size={14} /></button>
          <button onClick={() => onExport("json")}><FileJson size={20} /><strong>JSON backup</strong><span>Complete app data</span><Download size={14} /></button>
        </div>
        <button className="setting-action-row" onClick={onShare}><Share2 size={18} /><span><strong>Share current snapshot</strong><p>Send all available quotes and their source times</p></span></button>
        <button className="setting-action-row danger-row" onClick={() => setConfirmClear(true)}><Trash2 size={18} /><span><strong>Clear chart history</strong><p>Keep current quotes and alerts</p></span></button>
        {confirmClear && (
          <motion.div className="confirm-panel" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
            <p>Delete all locally collected samples and cached gold intraday history?</p>
            <div><button onClick={() => setConfirmClear(false)}>Cancel</button><button className="danger" onClick={() => { onClearHistory(); setConfirmClear(false); }}>Clear history</button></div>
          </motion.div>
        )}
      </section>

      <section className="settings-group source-group">
        <div className="settings-group-title"><ExternalLink size={16} /><span>Sources & methodology</span></div>
        <a href="https://xaus.com/api/" target="_blank" rel="noreferrer"><span><strong>XAUS</strong><p>Primary gold spot, FX table and gold intraday history</p></span><ExternalLink size={15} /></a>
        <a href="https://www.exchangerate-api.com/docs/free" target="_blank" rel="noreferrer"><span><strong>ExchangeRate-API</strong><p>Independent open FX fallback; normally daily updates</p></span><ExternalLink size={15} /></a>
        <a href="https://gold-api.com/" target="_blank" rel="noreferrer"><span><strong>Gold-API</strong><p>Independent live gold spot fallback</p></span><ExternalLink size={15} /></a>
        <a href="https://finance.yahoo.com/" target="_blank" rel="noreferrer"><span><strong>Yahoo Finance · AllOrigins</strong><p>Hourly FX candles; CORS relay used only when direct access fails</p></span><ExternalLink size={15} /></a>
        <a href="https://github.com/fawazahmed0/currency-api" target="_blank" rel="noreferrer"><span><strong>Currency-API daily archive</strong><p>Dated FX reference fallback for day and week comparisons</p></span><ExternalLink size={15} /></a>
        <div className="methodology-note">GBP/SAR is calculated from SAR per USD ÷ GBP per USD using one consistent table. A one-minute app refresh checks for new data; it does not imply that every upstream FX source republishes each minute. Historical comparisons select the nearest real observation within a strict tolerance. Two-hour readings require intraday data; daily references can only fill day and week intervals.</div>
      </section>

      <section className="reset-section">
        <button onClick={() => setConfirmReset(true)}><RotateCcw size={15} /> Reset all app data</button>
        {confirmReset && <div className="confirm-panel"><p>This removes quotes, history, alerts and preferences from this browser.</p><div><button onClick={() => setConfirmReset(false)}>Cancel</button><button className="danger" onClick={onResetAll}>Reset everything</button></div></div>}
      </section>
      <footer className="app-footer"><div className="brand-mark small">P</div><strong>Parity</strong><span>Version 1.0 · Local-first market dashboard</span><p>Indicative data only, not financial advice or a tradable quote.</p></footer>
    </motion.div>
  );
}
