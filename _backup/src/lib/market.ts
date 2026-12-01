import { INSTRUMENTS } from "../data/instruments";
import type { FetchResult, InstrumentId, PricePoint, RawQuote } from "../types";

const XAUS_URL = "https://xaus.com/api/v1/spot";
const FX_FALLBACK_URL = "https://open.er-api.com/v6/latest/USD";
const GOLD_FALLBACK_URL = "https://api.gold-api.com/price/XAU";
const GOLD_INTRADAY_URL = "https://xaus.com/api/v1/intraday?symbol=xau&hours=24";

const asRecord = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === "object" ? (value as Record<string, unknown>) : {};

const positiveNumber = (value: unknown): number | null => {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};

export async function fetchJson(url: string, timeoutMs = 12_000): Promise<unknown> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) throw new Error(`${response.status} ${response.statusText}`.trim());
    return await response.json();
  } finally {
    window.clearTimeout(timeout);
  }
}

function isoFromUnknown(value: unknown, fallback = new Date().toISOString()): string {
  if (typeof value === "string" && !Number.isNaN(Date.parse(value))) return new Date(value).toISOString();
  if (typeof value === "number" && Number.isFinite(value)) {
    const milliseconds = value < 10_000_000_000 ? value * 1000 : value;
    return new Date(milliseconds).toISOString();
  }
  return fallback;
}

function parseXaus(payload: unknown): Partial<Record<InstrumentId, RawQuote>> {
  const data = asRecord(payload);
  const fx = asRecord(data.fx_rates);
  const egp = positiveNumber(fx.EGP);
  const sar = positiveNumber(fx.SAR);
  const gbp = positiveNumber(fx.GBP);
  const gold = positiveNumber(data.spot_usd_oz);
  const asOf = isoFromUnknown(data.updated_at);
  const goldAsOf = isoFromUnknown(data.price_as_of, asOf);
  const fxStale = data.fx_stale === true;
  const dataState = asRecord(data.data_state);
  const goldStale = data.stale === true || dataState.status === "stale";
  const result: Partial<Record<InstrumentId, RawQuote>> = {};

  if (egp) {
    result["usd-egp"] = {
      value: egp,
      provider: "XAUS",
      asOf,
      stale: fxStale,
      note: "Direct USD/EGP rate from the XAUS foreign-exchange table.",
    };
  }
  if (sar) {
    result["usd-sar"] = {
      value: sar,
      provider: "XAUS",
      asOf,
      stale: fxStale,
      note: "Direct USD/SAR rate from the XAUS foreign-exchange table.",
    };
  }
  if (sar && gbp) {
    result["gbp-sar"] = {
      value: sar / gbp,
      provider: "XAUS",
      asOf,
      stale: fxStale,
      note: `${sar.toFixed(4)} SAR/USD ÷ ${gbp.toFixed(6)} GBP/USD`,
    };
  }
  if (gold) {
    result["xau-usd"] = {
      value: gold,
      provider: "XAUS",
      asOf: goldAsOf,
      stale: goldStale,
      note: "Live indicative spot price per troy ounce, cached by XAUS for up to 60 seconds.",
    };
  }
  return result;
}

function parseFxFallback(payload: unknown): Partial<Record<InstrumentId, RawQuote>> {
  const data = asRecord(payload);
  if (data.result !== "success") throw new Error("ExchangeRate-API returned an unsuccessful response");
  const rates = asRecord(data.rates);
  const egp = positiveNumber(rates.EGP);
  const sar = positiveNumber(rates.SAR);
  const gbp = positiveNumber(rates.GBP);
  if (!egp || !sar || !gbp) throw new Error("ExchangeRate-API is missing a required currency");
  const asOf = isoFromUnknown(data.time_last_update_unix);
  return {
    "usd-egp": {
      value: egp,
      provider: "ExchangeRate-API",
      asOf,
      stale: false,
      note: "Open reference rate. The provider normally publishes one daily FX update.",
    },
    "gbp-sar": {
      value: sar / gbp,
      provider: "ExchangeRate-API",
      asOf,
      stale: false,
      note: `${sar.toFixed(4)} SAR/USD ÷ ${gbp.toFixed(6)} GBP/USD`,
    },
    "usd-sar": {
      value: sar,
      provider: "ExchangeRate-API",
      asOf,
      stale: false,
      note: "Open reference rate. The provider normally publishes one daily FX update.",
    },
  };
}

function parseGoldFallback(payload: unknown): RawQuote {
  const data = asRecord(payload);
  const value = positiveNumber(data.price);
  if (!value) throw new Error("Gold-API returned no valid price");
  return {
    value,
    provider: "Gold-API",
    asOf: isoFromUnknown(data.updatedAt),
    stale: false,
    note: "Live spot price per troy ounce from the independent Gold-API fallback.",
  };
}

const errorText = (error: unknown) => {
  if (error instanceof DOMException && error.name === "AbortError") return "request timed out";
  return error instanceof Error ? error.message : "unknown network error";
};

export async function fetchMarketQuotes(): Promise<FetchResult> {
  const quotes: Partial<Record<InstrumentId, RawQuote>> = {};
  const errors: string[] = [];
  let missing = INSTRUMENTS.map((instrument) => instrument.id);

  try {
    Object.assign(quotes, parseXaus(await fetchJson(XAUS_URL)));
    missing = missing.filter((id) => !quotes[id]);
  } catch (error) {
    errors.push(`XAUS: ${errorText(error)}`);
  }

  const missingFx = missing.filter((id) => id !== "xau-usd");
  const fallbackJobs: Promise<void>[] = [];

  if (missingFx.length) {
    fallbackJobs.push(
      fetchJson(FX_FALLBACK_URL)
        .then((payload) => {
          const fxQuotes = parseFxFallback(payload);
          missingFx.forEach((id) => {
            if (fxQuotes[id]) quotes[id] = fxQuotes[id];
          });
        })
        .catch((error) => {
          errors.push(`FX fallback: ${errorText(error)}`);
        }),
    );
  }

  if (missing.includes("xau-usd")) {
    fallbackJobs.push(
      fetchJson(GOLD_FALLBACK_URL)
        .then((payload) => {
          quotes["xau-usd"] = parseGoldFallback(payload);
        })
        .catch((error) => {
          errors.push(`Gold fallback: ${errorText(error)}`);
        }),
    );
  }

  await Promise.all(fallbackJobs);
  if (!Object.keys(quotes).length) throw new Error(errors.join(" · ") || "No market data available");
  return { quotes, errors };
}

export async function fetchGoldIntraday(): Promise<PricePoint[]> {
  const payload = asRecord(await fetchJson(GOLD_INTRADAY_URL));
  if (!Array.isArray(payload.points)) throw new Error("Gold history is unavailable");
  return payload.points
    .map((point) => {
      const row = asRecord(point);
      const value = positiveNumber(row.p);
      const timestamp = positiveNumber(row.t);
      return value && timestamp ? { t: timestamp * 1000, value } : null;
    })
    .filter((point): point is PricePoint => point !== null)
    .sort((a, b) => a.t - b.t);
}
