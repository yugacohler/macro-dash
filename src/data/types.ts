/**
 * Term-structure records for Macro Dash.
 *
 * `sourceType` describes how a point was produced:
 * - `observed` — an authored anchor of the series
 * - `interpolated` — a deterministic fill between anchors
 *
 * On the synthetic dataset both values are model facts, not market prints.
 * A later official series can reuse this shape with `isSynthetic: false`
 * and its own provenance string.
 */

export type YieldSourceType = "observed" | "interpolated";

/** Yields are stored in percent per annum, not as a decimal fraction. */
export type YieldUnits = "percent_per_annum";

export interface YieldObservation {
  /** ISO date `YYYY-MM-DD` of the curve this point belongs to. */
  date: string;
  /** Tenor in months. 3 is the 3-month bill, 120 the 10-year, 360 the 30-year. */
  maturityMonths: number;
  /** Yield in percent per annum. */
  yieldPct: number;
  sourceType: YieldSourceType;
}

export interface YieldCurveSnapshot {
  date: string;
  /** Illustrative regime id. Not an NBER or Federal Reserve date. */
  regimeId: string;
  observations: readonly YieldObservation[];
}

export interface YieldRegime {
  id: string;
  label: string;
  /** Inclusive `YYYY-MM-DD`. */
  start: string;
  /** Inclusive `YYYY-MM-DD`. */
  end: string;
  summary: string;
}

export interface YieldCurveDataset {
  id: string;
  name: string;
  /** Human-readable origin of the numbers. Required reading before citing them. */
  provenance: string;
  units: YieldUnits;
  isSynthetic: boolean;
  maturityMonths: readonly number[];
  regimes: readonly YieldRegime[];
  snapshots: readonly YieldCurveSnapshot[];
}
