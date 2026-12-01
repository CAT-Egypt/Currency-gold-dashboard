export type InstrumentId = "usd-egp" | "gbp-sar" | "usd-sar" | "xau-usd";
export type ViewId = "rates" | "convert" | "alerts" | "settings";
export type QuoteState = "live" | "stale" | "cached" | "unavailable";
export type AlertDirection = "above" | "below";

export interface Instrument {
  id: InstrumentId;
  base: string;
  quote: string;
  name: string;
  shortName: string;
  unitLabel: string;
  accent: string;
  accentRgb: string;
  decimals: number;
  description: string;
  quickAmounts: number[];
  kind: "currency" | "metal";
}

export interface PricePoint {
  t: number;
  value: number;
}

export type LookbackKey = "twoHours" | "yesterday" | "twoDays" | "week";
export type TrendDirection = "up" | "down" | "flat" | "unavailable";

export interface HistoricalSeries {
  points: PricePoint[];
  daily: PricePoint[];
  provider: string;
  fetchedAt: number;
}

export interface HistoricalReading {
  key: LookbackKey;
  label: string;
  targetTime: number;
  actualTime: number | null;
  value: number | null;
  changePct: number | null;
  direction: TrendDirection;
  granularity: "hourly" | "daily" | "unavailable";
  provider: string | null;
}

export interface Quote {
  id: InstrumentId;
  value: number;
  previousValue: number | null;
  change: number | null;
  changePct: number | null;
  provider: string;
  asOf: string;
  fetchedAt: number;
  state: QuoteState;
  note?: string;
}

export interface RawQuote {
  value: number;
  provider: string;
  asOf: string;
  stale: boolean;
  note?: string;
}

export interface FetchResult {
  quotes: Partial<Record<InstrumentId, RawQuote>>;
  errors: string[];
}

export interface PersistedMarket {
  quotes: Partial<Record<InstrumentId, Quote>>;
  history: Record<InstrumentId, PricePoint[]>;
  goldIntraday: PricePoint[];
  goldHistoryFetchedAt: number | null;
  historical: Partial<Record<InstrumentId, HistoricalSeries>>;
  lastSuccessAt: number | null;
}

export interface Settings {
  autoRefresh: boolean;
  refreshOnReturn: boolean;
  haptics: boolean;
  use24Hour: boolean;
  precise: boolean;
}

export interface AlertRule {
  id: string;
  instrumentId: InstrumentId;
  direction: AlertDirection;
  target: number;
  enabled: boolean;
  triggered: boolean;
  createdAt: number;
  lastTriggeredAt?: number;
}

export interface ActivityEvent {
  id: string;
  type: "alert" | "system";
  instrumentId?: InstrumentId;
  title: string;
  detail: string;
  createdAt: number;
}

export interface ConverterState {
  instrumentId: InstrumentId;
  amount: string;
  reversed: boolean;
}
