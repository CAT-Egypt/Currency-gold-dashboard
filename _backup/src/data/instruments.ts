import type { Instrument, InstrumentId, Settings } from "../types";

export const INSTRUMENTS: Instrument[] = [
  {
    id: "usd-egp",
    base: "USD",
    quote: "EGP",
    name: "US Dollar to Egyptian Pound",
    shortName: "US Dollar",
    unitLabel: "1 USD",
    accent: "#B8F28D",
    accentRgb: "184, 242, 141",
    decimals: 2,
    description: "Indicative mid-market Egyptian pounds for one US dollar, before bank or exchange fees.",
    quickAmounts: [1, 10, 100, 500, 1000],
    kind: "currency",
  },
  {
    id: "gbp-sar",
    base: "GBP",
    quote: "SAR",
    name: "British Pound to Saudi Riyal",
    shortName: "British Pound",
    unitLabel: "1 GBP",
    accent: "#C7B9FF",
    accentRgb: "199, 185, 255",
    decimals: 4,
    description: "A cross-rate calculated as SAR per USD divided by GBP per USD from the same FX table.",
    quickAmounts: [1, 10, 100, 500, 1000],
    kind: "currency",
  },
  {
    id: "usd-sar",
    base: "USD",
    quote: "SAR",
    name: "US Dollar to Saudi Riyal",
    shortName: "US Dollar",
    unitLabel: "1 USD",
    accent: "#8ED8FF",
    accentRgb: "142, 216, 255",
    decimals: 4,
    description: "Indicative mid-market Saudi riyals for one US dollar. The riyal is officially pegged to the dollar.",
    quickAmounts: [1, 10, 100, 500, 1000],
    kind: "currency",
  },
  {
    id: "xau-usd",
    base: "XAU",
    quote: "USD",
    name: "Gold Ounce to US Dollar",
    shortName: "Gold · troy ounce",
    unitLabel: "1 troy oz",
    accent: "#F4C76A",
    accentRgb: "244, 199, 106",
    decimals: 2,
    description: "Spot price for one troy ounce of gold (31.1034768 grams), quoted in US dollars.",
    quickAmounts: [0.1, 0.5, 1, 5, 10],
    kind: "metal",
  },
];

export const INSTRUMENT_MAP = Object.fromEntries(
  INSTRUMENTS.map((instrument) => [instrument.id, instrument]),
) as Record<InstrumentId, Instrument>;

export const DEFAULT_SETTINGS: Settings = {
  autoRefresh: true,
  refreshOnReturn: true,
  haptics: true,
  use24Hour: false,
  precise: false,
};

export const REFRESH_INTERVAL = 60_000;
export const MAX_HISTORY_POINTS = 240;
