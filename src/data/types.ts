/**
 * Term-structure records for Macro Dash.
 *
 * `sourceType` describes how a point was produced:
 * - `observed` — an authored anchor of the series
 * - `interpolated` — a deterministic fill between anchors
 *
 * On the synthetic dataset both values are model facts, not market prints.
 * An official series reuses {@link YieldDatasetIdentity} with `isSynthetic: false`.
 * Unpublished official tenors are null on that series. They are not stored here,
 * because `yieldPct` on this interface is a printed number.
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
  /**
   * Regime id for this curve.
   * On the synthetic series it is an illustrative regime, not an NBER date.
   * On an official Treasury snapshot it is the spline method in force that day.
   */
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

/**
 * Shared identity of a yield dataset.
 * The synthetic scenario and the official Treasury series both carry these fields.
 * `maturityMonths` is the tenor grid. It does not by itself say that every tenor
 * was published on every date.
 */
export interface YieldDatasetIdentity {
  id: string;
  name: string;
  /** Human-readable origin of the numbers. Required reading before citing them. */
  provenance: string;
  units: YieldUnits;
  isSynthetic: boolean;
  maturityMonths: readonly number[];
}

export interface YieldCurveDataset extends YieldDatasetIdentity {
  regimes: readonly YieldRegime[];
  snapshots: readonly YieldCurveSnapshot[];
}
