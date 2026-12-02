import { observationAt } from "./curveMath";
import type { YieldCurveSnapshot } from "./types";

/** At most two pinned curves, so the threads stay readable. */
export const MAX_PINNED_CURVES = 2;

/**
 * Comparison strokes. Muted emerald-slate, then a cooler slate.
 * Burgundy `#9E1F47` is the inversion filament and is not in this list.
 */
export const COMPARISON_STROKES = ["#5C7A6E", "#3E5964"] as const;

export const COMPARE_PRESETS = [
  { id: "pre-gfc", label: "Pre-GFC", date: "2007-02-27" },
  { id: "covid-low", label: "COVID Low", date: "2020-03-09" },
  { id: "peak-inversion", label: "Peak Inversion", date: "2023-07-03" },
] as const;

export type ComparePresetId = (typeof COMPARE_PRESETS)[number]["id"];

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isIsoDate(value: string): boolean {
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

export function comparisonStroke(index: number): string {
  const stroke = COMPARISON_STROKES[index];
  if (!stroke) throw new Error(`Comparison stroke ${index} is outside the two pinned curves`);
  return stroke;
}

/**
 * Active yield minus pinned yield, in basis points.
 * Null when either date did not publish that tenor. A missing print is not zero.
 */
export function tenorDeltaBp(
  active: YieldCurveSnapshot | undefined,
  pinned: YieldCurveSnapshot | undefined,
  maturityMonths: number,
): number | null {
  if (!active || !pinned) return null;
  const left = observationAt(active, maturityMonths)?.yieldPct;
  const right = observationAt(pinned, maturityMonths)?.yieldPct;
  if (left === undefined || right === undefined) return null;
  if (!Number.isFinite(left) || !Number.isFinite(right)) return null;
  return Math.round((left - right) * 100);
}

export function pinDate(pinned: readonly string[], date: string): readonly string[] {
  if (!isIsoDate(date) || pinned.includes(date) || pinned.length >= MAX_PINNED_CURVES)
    return pinned;
  return [...pinned, date];
}

export function unpinDate(pinned: readonly string[], date: string): readonly string[] {
  if (!pinned.includes(date)) return pinned;
  return pinned.filter((item) => item !== date);
}

/** Pin the date, or remove it when it is already pinned. A third date is ignored. */
export function togglePinned(pinned: readonly string[], date: string): readonly string[] {
  if (pinned.includes(date)) return unpinDate(pinned, date);
  return pinDate(pinned, date);
}

function paramsFrom(search: string): URLSearchParams {
  return new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
}

export function dateFromSearch(search: string): string | null {
  const value = paramsFrom(search).get("date");
  if (!value || !isIsoDate(value)) return null;
  return value;
}

/** Up to two unique ISO dates, in the order written. Invalid tokens are dropped. */
export function compareDatesFromSearch(search: string): string[] {
  const raw = paramsFrom(search).get("compare");
  if (!raw) return [];
  const dates: string[] = [];
  for (const part of raw.split(",")) {
    const date = part.trim();
    if (!isIsoDate(date) || dates.includes(date)) continue;
    dates.push(date);
    if (dates.length === MAX_PINNED_CURVES) break;
  }
  return dates;
}

/**
 * Writes `date` and `compare` and preserves every other query parameter.
 * An empty compare list removes the parameter. Commas are decoded on read.
 */
export function searchWithExplorer(
  search: string,
  update: { date?: string | null; compare?: readonly string[] | null },
): string {
  const params = paramsFrom(search);
  if (update.date !== undefined) {
    if (update.date && isIsoDate(update.date)) params.set("date", update.date);
    else params.delete("date");
  }
  if (update.compare !== undefined) {
    const compare = (update.compare ?? [])
      .filter((date) => isIsoDate(date))
      .slice(0, MAX_PINNED_CURVES);
    if (compare.length > 0) params.set("compare", compare.join(","));
    else params.delete("compare");
  }
  const query = params.toString();
  return query.length > 0 ? `?${query}` : "";
}

export function stepSnapshots(length: number, index: number, direction: -1 | 1): number {
  if (length <= 0) return 0;
  return Math.min(length - 1, Math.max(0, index + direction));
}

/** Shift a calendar day by whole months, clamping the day to the target month. */
export function addCalendarMonths(isoDate: string, months: number): string {
  if (!isIsoDate(isoDate) || months === 0) return isoDate;
  const [year, month, day] = isoDate.split("-").map(Number);
  if (year === undefined || month === undefined || day === undefined) return isoDate;
  const first = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
  ).getUTCDate();
  const result = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), Math.min(day, lastDay)),
  );
  const y = result.getUTCFullYear();
  const m = String(result.getUTCMonth() + 1).padStart(2, "0");
  const d = String(result.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Move to the observation on the calendar month `months` away.
 * Forward lands on the first date on or after the target. Backward lands on
 * the last date on or before it. If that row is the current one, move one
 * observation so the key still travels when the series is sparse.
 * `dates` must be sorted ascending.
 */
export function stepCalendarMonths(
  dates: readonly string[],
  index: number,
  months: number,
): number {
  const current = dates[index];
  if (!current || months === 0 || dates.length === 0) return index;
  const target = addCalendarMonths(current, months);
  const direction: -1 | 1 = months > 0 ? 1 : -1;
  let next: number;
  if (direction > 0) {
    const found = dates.findIndex((date) => date >= target);
    next = found >= 0 ? found : dates.length - 1;
  } else {
    let found = -1;
    for (let cursor = 0; cursor < dates.length; cursor += 1) {
      const date = dates[cursor];
      if (date !== undefined && date <= target) found = cursor;
      else break;
    }
    next = found >= 0 ? found : 0;
  }
  if (next === index) return stepSnapshots(dates.length, index, direction);
  return next;
}
