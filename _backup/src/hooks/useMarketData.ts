import { useCallback, useEffect, useRef, useState } from "react";
import { INSTRUMENTS, MAX_HISTORY_POINTS, REFRESH_INTERVAL } from "../data/instruments";
import { fetchGoldIntraday, fetchMarketQuotes } from "../lib/market";
import { fetchHistoricalSeries } from "../lib/history";
import { EMPTY_MARKET, STORAGE_KEYS, readStorage, writeStorage } from "../lib/storage";
import type { PersistedMarket, Quote, Settings } from "../types";

function loadMarket(): PersistedMarket {
  const stored = readStorage<PersistedMarket>(STORAGE_KEYS.market, EMPTY_MARKET);
  return {
    ...EMPTY_MARKET,
    ...stored,
    quotes: Object.fromEntries(
      Object.entries(stored.quotes ?? {}).map(([id, quote]) => [id, { ...quote, state: "cached" }]),
    ),
    history: { ...EMPTY_MARKET.history, ...(stored.history ?? {}) },
    historical: stored.historical ?? {},
  };
}

export function useMarketData(settings: Settings) {
  const [market, setMarket] = useState<PersistedMarket>(loadMarket);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [nextRefreshAt, setNextRefreshAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyErrors, setHistoryErrors] = useState<string[]>([]);
  const inFlight = useRef(false);
  const historyInFlight = useRef(false);
  const historyAttemptAt = useRef(0);
  const mounted = useRef(true);
  const marketRef = useRef(market);
  const settingsRef = useRef(settings);
  marketRef.current = market;
  settingsRef.current = settings;

  const refreshHistorical = useCallback(async (force = false) => {
    if (historyInFlight.current || !navigator.onLine) return;
    const existing = marketRef.current.historical;
    const needsHistory = INSTRUMENTS.some(({ id }) => !existing[id] || Date.now() - (existing[id]?.fetchedAt ?? 0) > 15 * 60 * 1000);
    if (!force && !needsHistory) return;
    if (!force && Date.now() - historyAttemptAt.current < 5 * 60 * 1000) return;

    historyInFlight.current = true;
    historyAttemptAt.current = Date.now();
    setHistoryLoading(true);
    setHistoryErrors([]);

    await Promise.all(
      INSTRUMENTS.map(async ({ id }) => {
        try {
          const series = await fetchHistoricalSeries(id);
          if (mounted.current) {
            setMarket((previous) => ({
              ...previous,
              historical: { ...previous.historical, [id]: series },
            }));
          }
        } catch (historyError) {
          if (mounted.current) {
            const message = historyError instanceof Error ? historyError.message : "unknown history error";
            setHistoryErrors((previous) => [...previous, `${id}: ${message}`]);
          }
        }
      }),
    );

    if (mounted.current) setHistoryLoading(false);
    historyInFlight.current = false;
  }, []);

  const refresh = useCallback(async () => {
    if (inFlight.current) return;
    if (!navigator.onLine) {
      setError("You’re offline. Saved rates remain visible and refresh will retry automatically.");
      setMarket((previous) => ({
        ...previous,
        quotes: Object.fromEntries(
          Object.entries(previous.quotes).map(([id, quote]) => [id, { ...quote, state: "cached" }]),
        ),
      }));
      setNextRefreshAt(Date.now() + REFRESH_INTERVAL);
      return;
    }

    inFlight.current = true;
    setIsRefreshing(true);
    setError(null);

    try {
      const result = await fetchMarketQuotes();
      if (!mounted.current) return;
      const fetchedAt = Date.now();
      setMarket((previous) => {
        const quotes = { ...previous.quotes };
        const history = { ...previous.history };

        INSTRUMENTS.forEach(({ id }) => {
          const raw = result.quotes[id];
          if (raw) {
            const previousValue = previous.quotes[id]?.value ?? null;
            const change = previousValue === null ? null : raw.value - previousValue;
            quotes[id] = {
              id,
              ...raw,
              previousValue,
              change,
              changePct: change !== null && previousValue ? (change / previousValue) * 100 : null,
              fetchedAt,
              state: raw.stale ? "stale" : "live",
            };
            history[id] = [...(previous.history[id] ?? []), { t: fetchedAt, value: raw.value }]
              .filter((point) => point.t > fetchedAt - 7 * 24 * 60 * 60 * 1000)
              .slice(-MAX_HISTORY_POINTS);
          } else if (previous.quotes[id]) {
            quotes[id] = { ...previous.quotes[id], state: "cached" } as Quote;
          }
        });

        return { ...previous, quotes, history, lastSuccessAt: fetchedAt };
      });
      setWarnings(result.errors);
      setRefreshVersion((version) => version + 1);

      const historyAge = Date.now() - (marketRef.current.goldHistoryFetchedAt ?? 0);
      if (!marketRef.current.goldIntraday.length || historyAge > 10 * 60 * 1000) {
        try {
          const points = await fetchGoldIntraday();
          if (mounted.current && points.length) {
            setMarket((previous) => ({
              ...previous,
              goldIntraday: points,
              goldHistoryFetchedAt: Date.now(),
            }));
          }
        } catch {
          // The live gold quote remains valid when optional historical data is unavailable.
        }
      }
    } catch (requestError) {
      if (!mounted.current) return;
      setError(requestError instanceof Error ? requestError.message : "Unable to refresh market data");
      setMarket((previous) => ({
        ...previous,
        quotes: Object.fromEntries(
          Object.entries(previous.quotes).map(([id, quote]) => [id, { ...quote, state: "cached" }]),
        ),
      }));
    } finally {
      if (mounted.current) {
        void refreshHistorical();
        setIsRefreshing(false);
        setNextRefreshAt(Date.now() + REFRESH_INTERVAL);
      }
      inFlight.current = false;
    }
  }, [refreshHistorical]);

  useEffect(() => {
    mounted.current = true;
    void refresh();
    return () => {
      mounted.current = false;
    };
  }, [refresh]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.market, market);
  }, [market]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!settings.autoRefresh || !nextRefreshAt) return;
    const delay = Math.max(0, nextRefreshAt - Date.now());
    const timer = window.setTimeout(() => void refresh(), delay);
    return () => window.clearTimeout(timer);
  }, [nextRefreshAt, refresh, settings.autoRefresh]);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (
        document.visibilityState === "visible" &&
        settingsRef.current.autoRefresh &&
        settingsRef.current.refreshOnReturn &&
        Date.now() - (marketRef.current.lastSuccessAt ?? 0) >= REFRESH_INTERVAL
      ) {
        void refresh();
      }
    };
    const onOnline = () => {
      if (settingsRef.current.autoRefresh) void refresh();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("online", onOnline);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("online", onOnline);
    };
  }, [refresh]);

  const hasQuotes = Object.keys(market.quotes).length > 0;

  return {
    market,
    isRefreshing,
    isInitialLoading: isRefreshing && !hasQuotes,
    error,
    warnings,
    nextRefreshAt,
    now,
    refreshVersion,
    historyLoading,
    historyErrors,
    refresh,
    clearHistory: () =>
      setMarket((previous) => ({
        ...previous,
        history: { "usd-egp": [], "gbp-sar": [], "usd-sar": [], "xau-usd": [] },
        goldIntraday: [],
        goldHistoryFetchedAt: null,
        historical: {},
      })),
  };
}
