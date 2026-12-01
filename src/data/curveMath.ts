import type { YieldCurveSnapshot, YieldObservation } from "./types";

export const THREE_MONTH_MONTHS = 3;
export const TWO_YEAR_MONTHS = 24;
export const TEN_YEAR_MONTHS = 120;

export function observationAt(
  snapshot: YieldCurveSnapshot,
  maturityMonths: number,
): YieldObservation | undefined {
  return snapshot.observations.find((observation) => observation.maturityMonths === maturityMonths);
}

export function requireYield(snapshot: YieldCurveSnapshot, maturityMonths: number): number {
  const observation = observationAt(snapshot, maturityMonths);
  if (!observation) {
    throw new Error(`No ${maturityMonths}-month yield on ${snapshot.date}`);
  }
  return observation.yieldPct;
}

/**
 * 10-year yield minus 2-year yield, in percentage points.
 * Negative when the 2-year is above the 10-year (an inversion).
 */
export function spread2s10sPct(snapshot: YieldCurveSnapshot): number {
  return requireYield(snapshot, TEN_YEAR_MONTHS) - requireYield(snapshot, TWO_YEAR_MONTHS);
}

/**
 * 10-year yield minus 3-month yield, in percentage points.
 * Same sign convention as {@link spread2s10sPct}.
 */
export function spread3m10yPct(snapshot: YieldCurveSnapshot): number {
  return requireYield(snapshot, TEN_YEAR_MONTHS) - requireYield(snapshot, THREE_MONTH_MONTHS);
}

/** True when the 2-year yield is strictly above the 10-year yield. */
export function isInverted2s10s(snapshot: YieldCurveSnapshot): boolean {
  return requireYield(snapshot, TWO_YEAR_MONTHS) > requireYield(snapshot, TEN_YEAR_MONTHS);
}

export function spreadToBasisPoints(spreadPct: number): number {
  return Math.round(spreadPct * 100);
}

/**
 * 10-year minus 2-year, or null when either tenor was not published.
 * A missing print is not treated as zero.
 */
export function read2s10s(snapshot: YieldCurveSnapshot): number | null {
  const twoYear = observationAt(snapshot, TWO_YEAR_MONTHS);
  const tenYear = observationAt(snapshot, TEN_YEAR_MONTHS);
  if (!twoYear || !tenYear) return null;
  return tenYear.yieldPct - twoYear.yieldPct;
}

/** 10-year minus 3-month, or null when either tenor was not published. */
export function read3m10y(snapshot: YieldCurveSnapshot): number | null {
  const bill = observationAt(snapshot, THREE_MONTH_MONTHS);
  const tenYear = observationAt(snapshot, TEN_YEAR_MONTHS);
  if (!bill || !tenYear) return null;
  return tenYear.yieldPct - bill.yieldPct;
}
