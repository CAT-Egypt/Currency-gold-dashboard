import type { Instrument } from "../types";

export function formatRate(
  value: number | null | undefined,
  instrument: Instrument,
  precise = false,
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const digits = precise ? Math.min(instrument.decimals + 2, 8) : instrument.decimals;
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

export function formatAmount(value: number, maximumFractionDigits = 2): string {
  if (!Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits,
    minimumFractionDigits: maximumFractionDigits > 2 ? 2 : 0,
  }).format(value);
}

export function formatTime(timestamp: number | string | null | undefined, use24Hour = false): string {
  if (!timestamp) return "Not yet";
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "Unknown";
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: !use24Hour,
  }).format(date);
}

export function formatShortTime(timestamp: number, use24Hour = false): string {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: !use24Hour,
  }).format(new Date(timestamp));
}

export function formatNumericDate(timestamp: number | string | null | undefined): string {
  if (!timestamp) return "—";
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

export function formatNumericDateTime(timestamp: number, use24Hour = false): string {
  return `${formatNumericDate(timestamp)} · ${formatShortTime(timestamp, use24Hour)}`;
}

export function formatDate(timestamp: number | string | null | undefined): string {
  if (!timestamp) return "—";
  const weekday = new Intl.DateTimeFormat("en-US", { weekday: "long" }).format(new Date(timestamp));
  return `${weekday} · ${formatNumericDate(timestamp)}`;
}

export function relativeTime(timestamp: number | null | undefined, now = Date.now()): string {
  if (!timestamp) return "never";
  const seconds = Math.max(0, Math.round((now - timestamp) / 1000));
  if (seconds < 10) return "just now";
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function downloadFile(filename: string, content: string, type: string): void {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
