import type { PersistedMarket } from "../types";

export const STORAGE_KEYS = {
  market: "parity.market.v1",
  settings: "parity.settings.v1",
  alerts: "parity.alerts.v1",
  activity: "parity.activity.v1",
  converter: "parity.converter.v1",
} as const;

export function readStorage<T>(key: string, fallback: T): T {
  try {
    const value = window.localStorage.getItem(key);
    return value ? ({ ...fallback, ...JSON.parse(value) } as T) : fallback;
  } catch {
    return fallback;
  }
}

export function readArrayStorage<T>(key: string): T[] {
  try {
    const value = window.localStorage.getItem(key);
    const parsed = value ? JSON.parse(value) : [];
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function writeStorage(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be unavailable in private browsing; live functionality still works.
  }
}

export const EMPTY_MARKET: PersistedMarket = {
  quotes: {},
  history: { "usd-egp": [], "gbp-sar": [], "usd-sar": [], "xau-usd": [] },
  goldIntraday: [],
  goldHistoryFetchedAt: null,
  historical: {},
  lastSuccessAt: null,
};
