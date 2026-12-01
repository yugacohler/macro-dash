import {
  loadTreasuryParYieldDataset,
  methodologyFor,
  type TreasuryParYieldDataset,
} from "./treasuryParYield.ts";
import type { YieldCurveDataset, YieldCurveSnapshot, YieldRegime } from "./types.ts";

/**
 * Navigation for the 1990–2026 Treasury window.
 * These are dated marks, not a replacement for the spline method stored on each row.
 * Every `date` is a business day present in the committed snapshot.
 */
export const OFFICIAL_PRESETS = [
  {
    id: "gulf",
    label: "1990 Gulf War / Early 90s",
    date: "1990-08-23",
    start: "1990-01-02",
    end: "1994-12-30",
  },
  {
    id: "dotcom",
    label: "2000 Dot-Com",
    date: "2000-08-01",
    start: "2000-01-01",
    end: "2000-12-31",
  },
  {
    id: "gfc",
    label: "2008 GFC",
    date: "2008-11-20",
    start: "2008-01-01",
    end: "2009-06-30",
  },
  {
    id: "covid",
    label: "2020 COVID ZLB",
    date: "2020-08-04",
    start: "2020-02-01",
    end: "2021-03-31",
  },
  {
    id: "tightening",
    label: "2022–2024 Tightening / Inversion",
    date: "2023-07-03",
    start: "2022-03-01",
    end: "2024-12-31",
  },
  {
    id: "current",
    label: "2025–2026 Current",
    date: "2026-11-30",
    start: "2025-01-01",
    end: "2026-11-30",
  },
] as const;

export type OfficialPresetId = (typeof OFFICIAL_PRESETS)[number]["id"];

/** Deep 2s10s inversion, and a business day, so the opening frame is a real print. */
export const OFFICIAL_DEFAULT_DATE = "2023-07-03";

export interface TerrainSample {
  /** Dataset the 3D mesh is built from. The synthetic series is not reduced. */
  dataset: YieldCurveDataset;
  /** Surface column → index in the full daily (or monthly) series. */
  snapshotIndex: readonly number[];
  /** Full-series index → surface column. */
  surfaceIndex: readonly number[];
  /** Null when the mesh uses every snapshot. */
  note: string | null;
}

/**
 * Published knots only, in the shape the prototypes already read.
 * A tenor Treasury left blank is omitted. It is not stored as zero.
 */
export function treasuryToYieldCurve(source: TreasuryParYieldDataset): YieldCurveDataset {
  const regimes: YieldRegime[] = source.methodologyRegimes.map((regime) => ({
    id: regime.id,
    label: regime.label,
    start: regime.start,
    end: regime.end,
    summary: regime.summary,
  }));

  const snapshots: YieldCurveSnapshot[] = source.dates.map((date, index) => {
    const observations = source.tenors.flatMap((tenor) => {
      const yieldPct = source.columns[tenor.id][index];
      if (yieldPct === null || yieldPct === undefined) return [];
      return [
        {
          date,
          maturityMonths: tenor.maturityMonths,
          yieldPct,
          sourceType: "observed" as const,
        },
      ];
    });
    return {
      date,
      regimeId: methodologyFor(date),
      observations,
    };
  });

  return {
    id: source.id,
    name: source.name,
    provenance: source.provenance,
    units: source.units,
    isSynthetic: false,
    maturityMonths: source.maturityMonths,
    regimes,
    snapshots,
  };
}

/**
 * Last published business day of each month, for the terrain mesh only.
 * The chosen row is that day's official print. Days are not averaged.
 */
export function terrainSample(dataset: YieldCurveDataset): TerrainSample {
  if (dataset.isSynthetic) {
    const identity = dataset.snapshots.map((_, index) => index);
    return { dataset, snapshotIndex: identity, surfaceIndex: identity, note: null };
  }

  const lastOfMonth = new Map<string, number>();
  dataset.snapshots.forEach((snapshot, index) => {
    lastOfMonth.set(snapshot.date.slice(0, 7), index);
  });
  const snapshotIndex = [...lastOfMonth.values()];
  const monthToSurface = new Map<string, number>();
  snapshotIndex.forEach((dailyIndex, surface) => {
    const date = dataset.snapshots[dailyIndex]?.date;
    if (date) monthToSurface.set(date.slice(0, 7), surface);
  });
  const surfaceIndex = dataset.snapshots.map((snapshot) => {
    const surface = monthToSurface.get(snapshot.date.slice(0, 7));
    return surface ?? 0;
  });
  const sampled: YieldCurveSnapshot[] = [];
  for (const index of snapshotIndex) {
    const snapshot = dataset.snapshots[index];
    if (snapshot) sampled.push(snapshot);
  }

  return {
    dataset: { ...dataset, snapshots: sampled },
    snapshotIndex,
    surfaceIndex,
    note: `Terrain: last business day of each month (${snapshotIndex.length} of ${dataset.snapshots.length} days). Nothing is averaged across days. The curve and readings are the selected business day. Blank segments were not published.`,
  };
}

export function officialPresetById(id: string): (typeof OFFICIAL_PRESETS)[number] | undefined {
  return OFFICIAL_PRESETS.find((preset) => preset.id === id);
}

/** First and last snapshots inside an inclusive calendar span. Weekends are skipped. */
export function indexCovering(
  dataset: YieldCurveDataset,
  start: string,
  end: string,
): { start: number; end: number } {
  let first = dataset.snapshots.findIndex((snapshot) => snapshot.date >= start);
  if (first < 0) first = 0;
  let last = dataset.snapshots.length - 1;
  for (let index = dataset.snapshots.length - 1; index >= 0; index -= 1) {
    const date = dataset.snapshots[index]?.date;
    if (date && date <= end) {
      last = index;
      break;
    }
  }
  if (last < first) last = first;
  return { start: first, end: last };
}

export function initialOfficialIndex(dataset: YieldCurveDataset, search: string): number {
  const requested = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search).get(
    "date",
  );
  if (requested) {
    const found = dataset.snapshots.findIndex((snapshot) => snapshot.date === requested);
    if (found >= 0) return found;
  }
  const fallback = dataset.snapshots.findIndex(
    (snapshot) => snapshot.date === OFFICIAL_DEFAULT_DATE,
  );
  return fallback >= 0 ? fallback : Math.max(0, dataset.snapshots.length - 1);
}

let officialCurve: Promise<YieldCurveDataset> | null = null;

/** Fetches the committed snapshot. The production bundle does not inline it. */
export function loadOfficialYieldCurve(): Promise<YieldCurveDataset> {
  if (!officialCurve) {
    const url = `${import.meta.env.BASE_URL}data/treasury-par-yields-daily.json`;
    officialCurve = fetch(url)
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Treasury snapshot request failed (${response.status})`);
        }
        return response.text();
      })
      .then((text) => loadTreasuryParYieldDataset(text))
      .then((parsed) => treasuryToYieldCurve(parsed))
      .catch((error: unknown) => {
        officialCurve = null;
        throw error;
      });
  }
  return officialCurve;
}
