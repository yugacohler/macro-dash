import type { YieldCurveDataset, YieldObservation, YieldRegime, YieldSourceType } from "./types";

/**
 * Deterministic illustrative US Treasury scenario.
 *
 * Anchors are hand-shaped so the well-known regime geometries are recognizable:
 * the Volcker highland, the long 1990s decline, the 2000 and 2006–07 inversions,
 * the ZIRP plain, the 2019 inversion, the 2020 collapse, the 2022–24 tightening,
 * and a 2025–26 normalization. Months between anchors are cosine interpolation
 * in time and are flagged `interpolated`.
 *
 * Nothing here is a Treasury, Federal Reserve, or vendor print.
 */

export const SYNTHETIC_DATA_BADGE = "SYNTHETIC / ILLUSTRATIVE DATA";

export const STANDARD_MATURITIES_MONTHS = [3, 6, 12, 24, 36, 60, 84, 120, 240, 360] as const;

export interface SyntheticAnchor {
  date: string;
  yields: readonly number[];
}

export const ILLUSTRATIVE_REGIMES: readonly YieldRegime[] = [
  {
    id: "volcker",
    label: "Volcker Peak",
    start: "1980-01-01",
    end: "1982-12-01",
    summary: "Illustrative double-digit yields, front of the curve above the 10-year.",
  },
  {
    id: "disinflation",
    label: "Disinflation",
    start: "1983-01-01",
    end: "1989-12-01",
    summary: "High but falling yields between the Volcker peak and the 1990s.",
  },
  {
    id: "expansion-90s",
    label: "1990s Expansion",
    start: "1990-01-01",
    end: "1999-12-01",
    summary: "A long decline in the level of yields, mostly upward sloping.",
  },
  {
    id: "dotcom",
    label: "Dot-com Inversion",
    start: "2000-01-01",
    end: "2000-12-01",
    summary: "Bills and the 2-year sit above the 10-year.",
  },
  {
    id: "easing-2000s",
    label: "Early-2000s Easing",
    start: "2001-01-01",
    end: "2005-12-01",
    summary: "A low front end and a steep walk out to the long bond.",
  },
  {
    id: "pre-gfc",
    label: "Pre-GFC Inversion",
    start: "2006-01-01",
    end: "2007-12-01",
    summary: "The front of the curve again finishes above the 10-year.",
  },
  {
    id: "crisis",
    label: "Crisis Break",
    start: "2008-01-01",
    end: "2008-12-01",
    summary: "The short end collapses while the long end stays elevated.",
  },
  {
    id: "zirp",
    label: "ZIRP",
    start: "2009-01-01",
    end: "2015-12-01",
    summary: "Bills near zero and a low, upward curve.",
  },
  {
    id: "late-cycle",
    label: "Late-cycle Hiking",
    start: "2016-01-01",
    end: "2019-02-01",
    summary: "A slow lift off the zero plain, still upward.",
  },
  {
    id: "inversion-2019",
    label: "2019 Inversion",
    start: "2019-03-01",
    end: "2019-10-01",
    summary: "A shallow inversion, 2-year just above the 10-year.",
  },
  {
    id: "pre-covid",
    label: "Pre-COVID",
    start: "2019-11-01",
    end: "2020-01-01",
    summary: "The shallow inversion fades before the shock.",
  },
  {
    id: "covid",
    label: "COVID Shock",
    start: "2020-02-01",
    end: "2020-12-01",
    summary: "The whole curve drops, with bills near the floor.",
  },
  {
    id: "reopening",
    label: "Reopening",
    start: "2021-01-01",
    end: "2022-02-01",
    summary: "The long end lifts while bills remain pinned.",
  },
  {
    id: "tightening",
    label: "2022–2024 Tightening",
    start: "2022-03-01",
    end: "2024-08-01",
    summary: "A rapid rise in the front end and a deep 2s10s inversion.",
  },
  {
    id: "easing-turn",
    label: "Easing Turn",
    start: "2024-09-01",
    end: "2024-12-01",
    summary: "The front end falls back through the 10-year.",
  },
  {
    id: "normalization",
    label: "2025–2026 Normalization",
    start: "2025-01-01",
    end: "2026-12-01",
    summary: "An illustrative return to a modest upward slope.",
  },
];

/**
 * Yield columns follow {@link STANDARD_MATURITIES_MONTHS}:
 * 3M, 6M, 1Y, 2Y, 3Y, 5Y, 7Y, 10Y, 20Y, 30Y.
 */
export const SYNTHETIC_ANCHORS: readonly SyntheticAnchor[] = [
  { date: "1980-01-01", yields: [12.4, 12.1, 11.8, 11.5, 11.25, 10.95, 10.8, 10.65, 10.5, 10.4] },
  { date: "1980-03-01", yields: [15.2, 14.6, 14.0, 13.5, 13.1, 12.75, 12.55, 12.35, 12.15, 12.05] },
  { date: "1981-06-01", yields: [16.3, 15.7, 15.1, 14.7, 14.45, 14.2, 14.1, 13.95, 13.7, 13.45] },
  { date: "1982-12-01", yields: [8.2, 8.4, 8.7, 9.3, 9.7, 10.2, 10.45, 10.55, 10.7, 10.6] },
  { date: "1985-06-01", yields: [7.1, 7.3, 7.8, 8.5, 8.9, 9.5, 9.9, 10.3, 10.7, 10.75] },
  { date: "1987-10-01", yields: [6.4, 6.8, 7.4, 8.0, 8.4, 8.9, 9.1, 9.2, 9.4, 9.25] },
  { date: "1989-04-01", yields: [9.05, 9.0, 8.95, 8.9, 8.85, 8.8, 8.78, 8.75, 8.8, 8.72] },
  { date: "1990-09-01", yields: [7.5, 7.55, 7.7, 7.95, 8.1, 8.4, 8.6, 8.8, 9.0, 8.95] },
  { date: "1993-10-01", yields: [3.1, 3.25, 3.5, 4.1, 4.5, 5.2, 5.55, 5.75, 6.3, 6.4] },
  { date: "1995-01-01", yields: [5.75, 6.2, 6.9, 7.4, 7.55, 7.7, 7.75, 7.65, 7.85, 7.8] },
  { date: "1998-10-01", yields: [4.4, 4.3, 4.2, 4.1, 4.15, 4.3, 4.5, 4.55, 5.15, 5.2] },
  { date: "2000-08-01", yields: [6.25, 6.25, 6.15, 6.05, 5.95, 5.85, 5.78, 5.7, 5.85, 5.75] },
  { date: "2003-06-01", yields: [0.92, 0.98, 1.1, 1.45, 1.9, 2.65, 3.2, 3.55, 4.45, 4.6] },
  { date: "2006-12-01", yields: [4.95, 4.95, 4.9, 4.7, 4.6, 4.5, 4.52, 4.55, 4.78, 4.72] },
  { date: "2007-06-01", yields: [5.05, 5.05, 5.0, 4.9, 4.8, 4.7, 4.75, 4.75, 5.0, 4.95] },
  { date: "2008-11-01", yields: [0.2, 0.45, 0.95, 1.2, 1.45, 2.05, 2.6, 3.4, 4.1, 3.95] },
  { date: "2009-12-01", yields: [0.06, 0.16, 0.35, 0.9, 1.45, 2.35, 3.05, 3.55, 4.4, 4.45] },
  { date: "2012-07-01", yields: [0.09, 0.13, 0.19, 0.26, 0.36, 0.68, 1.1, 1.53, 2.3, 2.6] },
  { date: "2015-12-01", yields: [0.16, 0.42, 0.65, 1.05, 1.3, 1.76, 2.05, 2.27, 2.67, 3.01] },
  { date: "2018-11-01", yields: [2.35, 2.48, 2.67, 2.83, 2.88, 2.95, 3.05, 3.12, 3.25, 3.35] },
  { date: "2019-08-01", yields: [2.0, 1.92, 1.78, 1.55, 1.48, 1.42, 1.48, 1.5, 1.82, 1.96] },
  { date: "2020-03-01", yields: [0.12, 0.14, 0.17, 0.28, 0.35, 0.48, 0.62, 0.72, 1.18, 1.32] },
  { date: "2020-08-01", yields: [0.1, 0.12, 0.13, 0.14, 0.16, 0.27, 0.47, 0.64, 1.15, 1.35] },
  { date: "2021-03-01", yields: [0.02, 0.04, 0.07, 0.16, 0.34, 0.86, 1.32, 1.64, 2.25, 2.36] },
  { date: "2022-03-01", yields: [0.48, 0.85, 1.35, 1.95, 2.1, 2.15, 2.18, 2.15, 2.5, 2.42] },
  { date: "2022-10-01", yields: [3.85, 4.15, 4.35, 4.4, 4.3, 4.15, 4.05, 3.95, 4.25, 4.05] },
  { date: "2023-07-01", yields: [5.4, 5.48, 5.35, 4.85, 4.5, 4.18, 4.02, 3.9, 4.15, 3.98] },
  { date: "2024-04-01", yields: [5.38, 5.32, 5.15, 4.9, 4.72, 4.55, 4.55, 4.5, 4.75, 4.62] },
  { date: "2024-09-01", yields: [4.85, 4.55, 4.15, 3.7, 3.6, 3.58, 3.68, 3.78, 4.15, 4.1] },
  { date: "2025-06-01", yields: [4.25, 4.15, 4.0, 3.9, 3.92, 4.02, 4.15, 4.28, 4.65, 4.58] },
  { date: "2025-12-01", yields: [3.65, 3.62, 3.58, 3.62, 3.7, 3.88, 4.02, 4.18, 4.52, 4.48] },
  { date: "2026-11-01", yields: [3.4, 3.46, 3.52, 3.64, 3.74, 3.92, 4.06, 4.22, 4.48, 4.55] },
];

const PROVENANCE =
  "Synthetic illustrative US Treasury yield scenario generated deterministically in this repository. " +
  "Anchor months are authored shapes for well-known monetary regimes; every other month is cosine " +
  "interpolation in time and is flagged interpolated. This is not a Treasury, Federal Reserve, or " +
  "commercial market-data print, and it must not be cited as one.";

export function monthIndex(isoDate: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) throw new Error(`Invalid ISO date: ${isoDate}`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (!Number.isInteger(year) || month < 1 || month > 12) {
    throw new Error(`Invalid ISO date: ${isoDate}`);
  }
  return year * 12 + (month - 1);
}

export function dateFromMonthIndex(index: number): string {
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  return `${year.toString().padStart(4, "0")}-${month.toString().padStart(2, "0")}-01`;
}

/** Cosine ease used between anchors. 0 and 1 stay put; 0.5 is the midpoint. */
export function cosineBlend(t: number): number {
  const clamped = Math.min(1, Math.max(0, t));
  return 0.5 - 0.5 * Math.cos(Math.PI * clamped);
}

function regimeIdFor(date: string): string {
  const month = monthIndex(date);
  const regime = ILLUSTRATIVE_REGIMES.find(
    (candidate) => monthIndex(candidate.start) <= month && month <= monthIndex(candidate.end),
  );
  if (!regime) throw new Error(`No illustrative regime covers ${date}`);
  return regime.id;
}

function validateAnchors(anchors: readonly SyntheticAnchor[]): void {
  let previous = -1;
  for (const anchor of anchors) {
    if (anchor.yields.length !== STANDARD_MATURITIES_MONTHS.length) {
      throw new Error(`Anchor ${anchor.date} does not cover every standard tenor`);
    }
    const current = monthIndex(anchor.date);
    if (current <= previous)
      throw new Error(`Anchors are not strictly chronological at ${anchor.date}`);
    previous = current;
    for (const yieldPct of anchor.yields) {
      if (!Number.isFinite(yieldPct) || yieldPct < 0 || yieldPct > 25) {
        throw new Error(`Anchor ${anchor.date} has a yield outside 0–25%: ${yieldPct}`);
      }
    }
  }
}

export function buildSyntheticYieldCurve(): YieldCurveDataset {
  validateAnchors(SYNTHETIC_ANCHORS);
  const first = SYNTHETIC_ANCHORS[0];
  const last = SYNTHETIC_ANCHORS[SYNTHETIC_ANCHORS.length - 1];
  if (!first || !last) throw new Error("Synthetic anchors are empty");

  const start = monthIndex(first.date);
  const end = monthIndex(last.date);
  const anchorMonths = SYNTHETIC_ANCHORS.map((anchor) => monthIndex(anchor.date));
  const snapshots = [];

  for (let month = start; month <= end; month += 1) {
    const date = dateFromMonthIndex(month);
    let right = anchorMonths.findIndex((anchorMonth) => anchorMonth >= month);
    if (right < 0) right = anchorMonths.length - 1;
    const rightAnchor = SYNTHETIC_ANCHORS[right];
    const rightMonth = anchorMonths[right];
    if (!rightAnchor || rightMonth === undefined) {
      throw new Error(`Missing anchor while building ${date}`);
    }

    let yields: readonly number[];
    let sourceType: YieldSourceType;
    if (rightMonth === month) {
      yields = rightAnchor.yields;
      sourceType = "observed";
    } else {
      const left = right - 1;
      const leftAnchor = SYNTHETIC_ANCHORS[left];
      const leftMonth = anchorMonths[left];
      if (!leftAnchor || leftMonth === undefined) {
        throw new Error(`Missing left anchor while building ${date}`);
      }
      const span = rightMonth - leftMonth;
      const t = cosineBlend(span === 0 ? 0 : (month - leftMonth) / span);
      yields = leftAnchor.yields.map((leftYield, tenor) => {
        const rightYield = rightAnchor.yields[tenor];
        if (rightYield === undefined)
          throw new Error(`Missing tenor ${tenor} on ${rightAnchor.date}`);
        return leftYield + (rightYield - leftYield) * t;
      });
      sourceType = "interpolated";
    }

    const observations: YieldObservation[] = STANDARD_MATURITIES_MONTHS.map(
      (maturityMonths, tenor) => {
        const yieldPct = yields[tenor];
        if (yieldPct === undefined) throw new Error(`Missing yield on ${date}`);
        return { date, maturityMonths, yieldPct, sourceType };
      },
    );

    snapshots.push({
      date,
      regimeId: regimeIdFor(date),
      observations,
    });
  }

  return {
    id: "synthetic-us-treasury-regimes-v1",
    name: "Illustrative US Treasury regimes, 1980–2026",
    provenance: PROVENANCE,
    units: "percent_per_annum",
    isSynthetic: true,
    maturityMonths: STANDARD_MATURITIES_MONTHS,
    regimes: ILLUSTRATIVE_REGIMES,
    snapshots,
  };
}

export function indexOfDate(dataset: YieldCurveDataset, date: string): number {
  const index = dataset.snapshots.findIndex((snapshot) => snapshot.date === date);
  if (index < 0) throw new Error(`No snapshot for ${date}`);
  return index;
}

export function regimeById(dataset: YieldCurveDataset, id: string): YieldRegime {
  const regime = dataset.regimes.find((candidate) => candidate.id === id);
  if (!regime) throw new Error(`Unknown regime ${id}`);
  return regime;
}
