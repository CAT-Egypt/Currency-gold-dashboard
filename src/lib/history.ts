import { fetchJson } from "./market";
import type { HistoricalReading, HistoricalSeries, InstrumentId, LookbackKey, PricePoint } from "../types";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const YAHOO_SYMBOLS: Partial<Record<InstrumentId, string>> = {
  "usd-egp": "USDEGP=X",
  "gbp-sar": "GBPSAR=X",
  "usd-sar": "USDSAR=X",
};

const asRecord = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === "object" ? (value as Record<string, unknown>) : {};

const positiveNumber = (value: unknown): number | null => {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};

function parseYahoo(payload: unknown): PricePoint[] {
  let data = asRecord(payload);
  if (typeof data.contents === "string") data = asRecord(JSON.parse(data.contents));
  const chart = asRecord(data.chart);
  const result = Array.isArray(chart.result) ? asRecord(chart.result[0]) : {};
  const timestamps = Array.isArray(result.timestamp) ? result.timestamp : [];
  const indicators = asRecord(result.indicators);
  const quoteGroups = Array.isArray(indicators.quote) ? indicators.quote : [];
  const quote = asRecord(quoteGroups[0]);
  const closes = Array.isArray(quote.close) ? quote.close : [];
  const cutoff = Date.now() - 9 * DAY;

  return timestamps
    .map((timestamp, index) => {
      const seconds = positiveNumber(timestamp);
      const value = positiveNumber(closes[index]);
      return seconds && value && seconds * 1000 >= cutoff ? { t: seconds * 1000, value } : null;
    })
    .filter((point): point is PricePoint => point !== null)
    .sort((a, b) => a.t - b.t);
}

async function fetchYahooSeries(symbol: string): Promise<HistoricalSeries> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=1mo&interval=1h&includePrePost=false`;
  let points: PricePoint[] = [];
  let provider = "Yahoo Finance";
  let directError: unknown = null;

  try {
    points = parseYahoo(await fetchJson(url, 8000));
  } catch (error) {
    directError = error;
  }

  if (!points.length) {
    try {
      const proxyUrl = `https://api.allorigins.win/get?url=${encodeURIComponent(url)}`;
      points = parseYahoo(await fetchJson(proxyUrl, 14_000));
      provider = "Yahoo Finance · AllOrigins";
    } catch (proxyError) {
      throw new Error(
        `Hourly history unavailable (${directError instanceof Error ? directError.message : "direct request failed"}; ${proxyError instanceof Error ? proxyError.message : "proxy request failed"})`,
      );
    }
  }

  if (!points.length) throw new Error("Yahoo Finance returned no valid hourly observations");
  return { points, daily: [], provider, fetchedAt: Date.now() };
}

function archiveDate(daysAgo: number): string {
  return new Date(Date.now() - daysAgo * DAY).toISOString().slice(0, 10);
}

function parseDailyFx(payload: unknown, id: InstrumentId, requestedDate: string): PricePoint {
  const data = asRecord(payload);
  const rates = asRecord(data.usd);
  const egp = positiveNumber(rates.egp);
  const sar = positiveNumber(rates.sar);
  const gbp = positiveNumber(rates.gbp);
  const value = id === "usd-egp" ? egp : id === "usd-sar" ? sar : sar && gbp ? sar / gbp : null;
  if (!value) throw new Error(`Daily archive is missing ${id}`);
  const date = typeof data.date === "string" ? data.date : requestedDate;
  return { t: Date.parse(`${date}T00:00:00Z`), value };
}

async function fetchDailyFxSeries(id: InstrumentId): Promise<HistoricalSeries> {
  const dates = [archiveDate(1), archiveDate(2), archiveDate(7)];
  const requests = dates.map(async (date) => {
    const path = `v1/currencies/usd.json`;
    const primary = `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${date}/${path}`;
    const fallback = `https://${date}.currency-api.pages.dev/${path}`;
    try {
      return parseDailyFx(await fetchJson(primary, 9000), id, date);
    } catch {
      return parseDailyFx(await fetchJson(fallback, 9000), id, date);
    }
  });
  const results = await Promise.allSettled(requests);
  const daily = results
    .filter((result): result is PromiseFulfilledResult<PricePoint> => result.status === "fulfilled")
    .map((result) => result.value)
    .filter((point) => Number.isFinite(point.t))
    .sort((a, b) => a.t - b.t);
  if (!daily.length) throw new Error("No daily FX archive observations available");
  return { points: [], daily, provider: "Currency-API daily archive", fetchedAt: Date.now() };
}

async function fetchGoldSeries(): Promise<HistoricalSeries> {
  const [intradayResult, dailyResult] = await Promise.allSettled([
    fetchJson("https://xaus.com/api/v1/intraday?symbol=xau&hours=48", 10_000),
    fetchJson("https://xaus.com/api/v1/history?days=10", 10_000),
  ]);

  let points: PricePoint[] = [];
  let daily: PricePoint[] = [];
  if (intradayResult.status === "fulfilled") {
    const data = asRecord(intradayResult.value);
    const rows = Array.isArray(data.points) ? data.points : [];
    points = rows
      .map((row) => {
        const point = asRecord(row);
        const seconds = positiveNumber(point.t);
        const value = positiveNumber(point.p);
        return seconds && value ? { t: seconds * 1000, value } : null;
      })
      .filter((point): point is PricePoint => point !== null);
  }
  if (dailyResult.status === "fulfilled") {
    const data = asRecord(dailyResult.value);
    const rows = Array.isArray(data.points) ? data.points : [];
    daily = rows
      .map((row) => {
        const point = asRecord(row);
        const value = positiveNumber(point.c);
        const timestamp = typeof point.d === "string" ? Date.parse(`${point.d}T00:00:00Z`) : Number.NaN;
        return value && Number.isFinite(timestamp) && timestamp >= Date.now() - 10 * DAY ? { t: timestamp, value } : null;
      })
      .filter((point): point is PricePoint => point !== null);
  }

  if (!points.length && !daily.length) throw new Error("XAUS returned no gold history");
  return {
    points: points.sort((a, b) => a.t - b.t),
    daily: daily.sort((a, b) => a.t - b.t),
    provider: "XAUS",
    fetchedAt: Date.now(),
  };
}

export async function fetchHistoricalSeries(id: InstrumentId): Promise<HistoricalSeries> {
  if (id === "xau-usd") return fetchGoldSeries();
  const symbol = YAHOO_SYMBOLS[id];
  if (!symbol) throw new Error("No historical symbol configured");
  try {
    return await fetchYahooSeries(symbol);
  } catch {
    return fetchDailyFxSeries(id);
  }
}

function closestPoint(points: PricePoint[], target: number, tolerance: number): PricePoint | null {
  let closest: PricePoint | null = null;
  let distance = Number.POSITIVE_INFINITY;
  points.forEach((point) => {
    const nextDistance = Math.abs(point.t - target);
    if (nextDistance <= tolerance && nextDistance < distance) {
      closest = point;
      distance = nextDistance;
    }
  });
  return closest;
}

const LOOKBACKS: { key: LookbackKey; label: string; offset: number }[] = [
  { key: "twoHours", label: "2H AGO", offset: 2 * HOUR },
  { key: "yesterday", label: "1D AGO", offset: DAY },
  { key: "twoDays", label: "2D AGO", offset: 2 * DAY },
  { key: "week", label: "1W AGO", offset: 7 * DAY },
];

export function buildLookbackReadings(
  series: HistoricalSeries | undefined,
  currentValue: number | null,
  referenceTime: number,
  isGold = false,
): HistoricalReading[] {
  return LOOKBACKS.map((lookback) => {
    const targetTime = referenceTime - lookback.offset;
    const hourlyTolerance = lookback.key === "twoHours" ? (isGold ? 45 * 60 * 1000 : 90 * 60 * 1000) : 3 * HOUR;
    let point = series ? closestPoint(series.points, targetTime, hourlyTolerance) : null;
    let granularity: HistoricalReading["granularity"] = "hourly";

    if (!point && lookback.key !== "twoHours" && series) {
      point = closestPoint(series.daily, targetTime, 36 * HOUR);
      granularity = "daily";
    }
    if (!point) granularity = "unavailable";

    const changePct = point && currentValue !== null ? ((currentValue - point.value) / point.value) * 100 : null;
    const direction = changePct === null
      ? "unavailable"
      : Math.abs(changePct) < 0.0005
        ? "flat"
        : changePct > 0
          ? "up"
          : "down";

    return {
      key: lookback.key,
      label: lookback.label,
      targetTime,
      actualTime: point?.t ?? null,
      value: point?.value ?? null,
      changePct,
      direction,
      granularity,
      provider: point && series ? series.provider : null,
    };
  });
}
