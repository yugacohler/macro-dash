import { SYNTHETIC_DATA_BADGE } from "./syntheticYieldCurve.ts";

export const OFFICIAL_BADGE_LABEL = "U.S. TREASURY · DAILY PAR YIELDS (1990–2026)";

export const OFFICIAL_BADGE_DETAIL =
  "Public domain, 17 U.S.C. § 105. % per annum. Quasi-cubic Hermite before 2021-12-06; monotone convex from 2021-12-06. Unpublished tenors are left blank.";

export interface ProvenanceBadgeModel {
  testId: "synthetic-badge" | "provenance-badge";
  label: string;
  detail: string;
  synthetic: boolean;
}

/** The amber synthetic badge and the official Treasury badge are mutually exclusive. */
export function provenanceBadge(dataset: { isSynthetic: boolean }): ProvenanceBadgeModel {
  if (dataset.isSynthetic) {
    return {
      testId: "synthetic-badge",
      label: SYNTHETIC_DATA_BADGE,
      detail:
        "Deterministic scenario for this prototype. Not an official Treasury observation. A model anchor is an authored month, not a market print.",
      synthetic: true,
    };
  }
  return {
    testId: "provenance-badge",
    label: OFFICIAL_BADGE_LABEL,
    detail: OFFICIAL_BADGE_DETAIL,
    synthetic: false,
  };
}
