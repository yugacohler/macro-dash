import { sampleYield } from "../../data/curveGaps";
import {
  TEN_YEAR_MONTHS,
  TWO_YEAR_MONTHS,
  isInverted2s10s,
  observationAt,
  read2s10s,
  requireYield,
  spread2s10sPct,
  spreadToBasisPoints,
} from "../../data/curveMath";
import { yieldAlongLogMaturity, segmentInversion } from "../../data/surface";
import { indexOfDate, regimeById } from "../../data/syntheticYieldCurve";
import type { YieldCurveDataset, YieldSourceType } from "../../data/types";

/**
 * Pure geometry for the hypsometric plan.
 *
 * The yield grid is log-linear in maturity and comes straight from the dataset.
 * Contours, the hatch, and the 2s10s strip read that grid. They do not rewrite it.
 * A sample on a standard tenor reports the month's source flag. A sample between
 * tenors is marked as interpolated even on an anchor month.
 */

export const PLAN_MATURITY_COUNT = 73;
export const CONTOUR_STEP_PCT = 1;
export const MIN_WINDOW_SPAN = 1;

export interface TimeWindow {
  /** Inclusive snapshot index. */
  start: number;
  /** Inclusive snapshot index. */
  end: number;
}

export interface HatchSpan {
  dateIndex: number;
  /** Inclusive sample-index runs where the inverted segment is on. */
  spans: { m0: number; m1: number }[];
}

export interface PlanField {
  dates: readonly string[];
  maturityMonths: readonly number[];
  /** `timeIndex * maturityCount + maturityIndex`. */
  yields: Float32Array;
  /** 10-year minus 2-year, percentage points, one per date. */
  spreads: Float32Array;
  inverted: Uint8Array;
  hatch: HatchSpan[];
  timeCount: number;
  maturityCount: number;
}

export interface ContourPoint {
  /** Continuous time index. */
  t: number;
  /** Continuous maturity-sample index. */
  m: number;
}

export interface ContourLine {
  /** Yield in percent per annum. */
  level: number;
  points: ContourPoint[];
  closed: boolean;
}

export type SampleProvenance =
  | "model-anchor"
  | "interpolated-month"
  | "interpolated-tenor"
  | "interpolated-month-and-tenor"
  | "official-print"
  | "not-published";

export interface PlanSample {
  date: string;
  dateIndex: number;
  maturityMonths: number;
  yieldPct: number;
  spread2s10sPct: number;
  spreadBp: number;
  inverted: boolean;
  provenance: SampleProvenance;
  sourceType: YieldSourceType;
}

export interface TenorComparison {
  maturityMonths: number;
  primaryPct: number;
  comparisonPct: number;
  deltaPct: number;
  deltaBp: number;
}

export interface CurveComparison {
  primaryDate: string;
  comparisonDate: string;
  tenors: TenorComparison[];
  primarySpreadPct: number;
  comparisonSpreadPct: number;
  spreadDeltaPct: number;
  spreadDeltaBp: number;
}

export interface InversionBand {
  startIndex: number;
  endIndex: number;
  startDate: string;
  endDate: string;
  monthCount: number;
}

export interface PlotHit {
  dateIndex: number;
  maturityMonths: number;
}

export const HYPSOMETRIC_PRESETS = [
  { id: "volcker", label: "Volcker Peak", date: "1981-06-01", regimeId: "volcker" },
  { id: "dotcom", label: "2000 Dot-Com", date: "2000-08-01", regimeId: "dotcom" },
  { id: "gfc", label: "2008 GFC", date: "2008-11-01", regimeId: "crisis" },
  { id: "zlb", label: "2020 ZLB", date: "2020-08-01", regimeId: "covid" },
  { id: "inversion", label: "2023 Inversion", date: "2023-07-01", regimeId: "tightening" },
] as const;

export type HypsometricPresetId = (typeof HYPSOMETRIC_PRESETS)[number]["id"];

export function logSpacedMaturities(minMonths: number, maxMonths: number, count: number): number[] {
  if (count < 2) throw new Error("Need at least two maturity samples");
  if (!(minMonths > 0) || !(maxMonths > minMonths)) {
    throw new Error("Maturity domain must be positive and ordered");
  }
  const logMin = Math.log(minMonths);
  const logMax = Math.log(maxMonths);
  const samples: number[] = [];
  for (let index = 0; index < count; index += 1) {
    if (index === 0) {
      samples.push(minMonths);
      continue;
    }
    if (index === count - 1) {
      samples.push(maxMonths);
      continue;
    }
    const t = index / (count - 1);
    samples.push(Math.exp(logMin + (logMax - logMin) * t));
  }
  return samples;
}

export function maturityToFraction(months: number, minMonths: number, maxMonths: number): number {
  const logMin = Math.log(minMonths);
  const logMax = Math.log(maxMonths);
  return (Math.log(months) - logMin) / (logMax - logMin);
}

export function fractionToMaturity(fraction: number, minMonths: number, maxMonths: number): number {
  const logMin = Math.log(minMonths);
  const logMax = Math.log(maxMonths);
  const t = Math.min(1, Math.max(0, fraction));
  return Math.exp(logMin + (logMax - logMin) * t);
}

/**
 * Snap to a standard tenor when the pointer is within `toleranceFraction` of the
 * log-maturity axis. The readout can then name 2Y instead of 24.4M.
 */
export function snapMaturityMonths(
  months: number,
  knots: readonly number[],
  minMonths: number,
  maxMonths: number,
  toleranceFraction = 0.012,
): number {
  const fraction = maturityToFraction(months, minMonths, maxMonths);
  let best = months;
  let bestDistance = toleranceFraction;
  for (const knot of knots) {
    const distance = Math.abs(maturityToFraction(knot, minMonths, maxMonths) - fraction);
    if (distance <= bestDistance) {
      bestDistance = distance;
      best = knot;
    }
  }
  return best;
}

export function buildPlanField(
  dataset: YieldCurveDataset,
  maturityCount = PLAN_MATURITY_COUNT,
): PlanField {
  const minMonths = dataset.maturityMonths[0];
  const maxMonths = dataset.maturityMonths[dataset.maturityMonths.length - 1];
  if (minMonths === undefined || maxMonths === undefined) {
    throw new Error("Dataset has no maturities");
  }
  const maturityMonths = logSpacedMaturities(minMonths, maxMonths, maturityCount);
  const timeCount = dataset.snapshots.length;
  const yields = new Float32Array(timeCount * maturityCount);
  const spreads = new Float32Array(timeCount);
  const inverted = new Uint8Array(timeCount);
  const hatch: HatchSpan[] = [];
  const knots = dataset.maturityMonths;

  for (let timeIndex = 0; timeIndex < timeCount; timeIndex += 1) {
    const snapshot = dataset.snapshots[timeIndex];
    if (!snapshot) continue;
    if (dataset.isSynthetic) {
      const knotYields = knots.map((months) => requireYield(snapshot, months));
      const twoYear = requireYield(snapshot, TWO_YEAR_MONTHS);
      const tenYear = requireYield(snapshot, TEN_YEAR_MONTHS);
      spreads[timeIndex] = tenYear - twoYear;
      inverted[timeIndex] = twoYear > tenYear ? 1 : 0;

      let runStart: number | null = null;
      const spans: { m0: number; m1: number }[] = [];
      for (let maturityIndex = 0; maturityIndex < maturityCount; maturityIndex += 1) {
        const months = maturityMonths[maturityIndex];
        if (months === undefined) continue;
        const yieldPct = yieldAlongLogMaturity(months, knots, knotYields);
        yields[timeIndex * maturityCount + maturityIndex] = yieldPct;
        const hot = segmentInversion(yieldPct, months, twoYear, tenYear) > 0;
        if (hot && runStart === null) runStart = maturityIndex;
        if (!hot && runStart !== null) {
          spans.push({ m0: runStart, m1: maturityIndex - 1 });
          runStart = null;
        }
      }
      if (runStart !== null) spans.push({ m0: runStart, m1: maturityCount - 1 });
      if (spans.length > 0) hatch.push({ dateIndex: timeIndex, spans });
      continue;
    }

    const twoYear = observationAt(snapshot, TWO_YEAR_MONTHS);
    const tenYear = observationAt(snapshot, TEN_YEAR_MONTHS);
    const spread = read2s10s(snapshot);
    spreads[timeIndex] = spread === null ? Number.NaN : spread;
    inverted[timeIndex] = spread !== null && spread < 0 ? 1 : 0;

    let runStart: number | null = null;
    const spans: { m0: number; m1: number }[] = [];
    for (let maturityIndex = 0; maturityIndex < maturityCount; maturityIndex += 1) {
      const months = maturityMonths[maturityIndex];
      if (months === undefined) continue;
      const yieldPct = sampleYield(knots, snapshot, months);
      const vertex = timeIndex * maturityCount + maturityIndex;
      if (yieldPct === null) {
        yields[vertex] = Number.NaN;
        if (runStart !== null) {
          spans.push({ m0: runStart, m1: maturityIndex - 1 });
          runStart = null;
        }
        continue;
      }
      yields[vertex] = yieldPct;
      const hot =
        twoYear !== undefined &&
        tenYear !== undefined &&
        segmentInversion(yieldPct, months, twoYear.yieldPct, tenYear.yieldPct) > 0;
      if (hot && runStart === null) runStart = maturityIndex;
      if (!hot && runStart !== null) {
        spans.push({ m0: runStart, m1: maturityIndex - 1 });
        runStart = null;
      }
    }
    if (runStart !== null) spans.push({ m0: runStart, m1: maturityCount - 1 });
    if (spans.length > 0) hatch.push({ dateIndex: timeIndex, spans });
  }

  return {
    dates: dataset.snapshots.map((snapshot) => snapshot.date),
    maturityMonths,
    yields,
    spreads,
    inverted,
    hatch,
    timeCount,
    maturityCount,
  };
}

export function bilinearYield(field: PlanField, timeIndex: number, maturityIndex: number): number {
  const { timeCount, maturityCount, yields } = field;
  if (timeCount < 1 || maturityCount < 1) throw new Error("Plan field is empty");
  const t = Math.min(timeCount - 1, Math.max(0, timeIndex));
  const m = Math.min(maturityCount - 1, Math.max(0, maturityIndex));
  const t0 = Math.floor(t);
  const m0 = Math.floor(m);
  const t1 = Math.min(timeCount - 1, t0 + 1);
  const m1 = Math.min(maturityCount - 1, m0 + 1);
  const tf = t - t0;
  const mf = m - m0;
  const at = (time: number, maturity: number) => yields[time * maturityCount + maturity] ?? 0;
  const y00 = at(t0, m0);
  const y10 = at(t1, m0);
  const y01 = at(t0, m1);
  const y11 = at(t1, m1);
  if (
    !Number.isFinite(y00) ||
    !Number.isFinite(y10) ||
    !Number.isFinite(y01) ||
    !Number.isFinite(y11)
  ) {
    return Number.NaN;
  }
  const y0 = y00 + (y10 - y00) * tf;
  const y1 = y01 + (y11 - y01) * tf;
  return y0 + (y1 - y0) * mf;
}

export function contourLevels(step = CONTOUR_STEP_PCT, maxYield = 16): number[] {
  if (step <= 0) throw new Error("Contour step must be positive");
  const levels: number[] = [];
  for (let level = step; level <= maxYield + 1e-9; level += step) {
    levels.push(Math.round(level * 1000) / 1000);
  }
  return levels;
}

export function isMajorContour(level: number): boolean {
  return Math.abs(level / 2 - Math.round(level / 2)) < 1e-6;
}

interface Segment {
  a: ContourPoint;
  b: ContourPoint;
}

function crossing(v0: number, v1: number, level: number): number {
  const span = v1 - v0;
  if (span === 0) return 0.5;
  return (level - v0) / span;
}

function cellSegments(
  v00: number,
  v10: number,
  v11: number,
  v01: number,
  level: number,
  timeIndex: number,
  maturityIndex: number,
): Segment[] {
  let mask = 0;
  if (v00 >= level) mask |= 1;
  if (v10 >= level) mask |= 2;
  if (v11 >= level) mask |= 4;
  if (v01 >= level) mask |= 8;
  if (mask === 0 || mask === 15) return [];

  const bottom: ContourPoint = {
    t: timeIndex + crossing(v00, v10, level),
    m: maturityIndex,
  };
  const right: ContourPoint = {
    t: timeIndex + 1,
    m: maturityIndex + crossing(v10, v11, level),
  };
  const top: ContourPoint = {
    t: timeIndex + crossing(v01, v11, level),
    m: maturityIndex + 1,
  };
  const left: ContourPoint = {
    t: timeIndex,
    m: maturityIndex + crossing(v00, v01, level),
  };
  const pair = (a: ContourPoint, b: ContourPoint): Segment => ({ a, b });
  const center = (v00 + v10 + v11 + v01) / 4;

  switch (mask) {
    case 1:
      return [pair(left, bottom)];
    case 2:
      return [pair(bottom, right)];
    case 3:
      return [pair(left, right)];
    case 4:
      return [pair(right, top)];
    case 5:
      return center >= level
        ? [pair(left, top), pair(bottom, right)]
        : [pair(left, bottom), pair(right, top)];
    case 6:
      return [pair(bottom, top)];
    case 7:
      return [pair(left, top)];
    case 8:
      return [pair(left, top)];
    case 9:
      return [pair(bottom, top)];
    case 10:
      return center >= level
        ? [pair(left, bottom), pair(right, top)]
        : [pair(left, top), pair(bottom, right)];
    case 11:
      return [pair(right, top)];
    case 12:
      return [pair(left, right)];
    case 13:
      return [pair(bottom, right)];
    case 14:
      return [pair(left, bottom)];
    default:
      return [];
  }
}

function pointKey(point: ContourPoint): string {
  return `${point.t.toFixed(4)}:${point.m.toFixed(4)}`;
}

function stitch(segments: readonly Segment[]): { points: ContourPoint[]; closed: boolean }[] {
  interface Link {
    key: string;
    point: ContourPoint;
    segment: number;
  }
  const links = new Map<string, Link[]>();
  const points = new Map<string, ContourPoint>();
  const add = (from: ContourPoint, to: ContourPoint, segment: number) => {
    const key = pointKey(from);
    const list = links.get(key);
    const link = { key: pointKey(to), point: to, segment };
    if (list) list.push(link);
    else links.set(key, [link]);
    if (!points.has(key)) points.set(key, from);
  };

  segments.forEach((segment, index) => {
    if (pointKey(segment.a) === pointKey(segment.b)) return;
    add(segment.a, segment.b, index);
    add(segment.b, segment.a, index);
  });

  const used = new Array<boolean>(segments.length).fill(false);
  const unusedDegree = (key: string) =>
    (links.get(key) ?? []).reduce((count, link) => count + (used[link.segment] ? 0 : 1), 0);

  const trace = (startKey: string): ContourPoint[] => {
    const start = points.get(startKey);
    if (!start) return [];
    const first = (links.get(startKey) ?? []).find((link) => !used[link.segment]);
    if (!first) return [];
    used[first.segment] = true;
    const line = [start, first.point];
    let previous = startKey;
    let current = first;
    for (let guard = 0; guard < segments.length + 2; guard += 1) {
      if (current.key === startKey) return line;
      const next = (links.get(current.key) ?? []).find(
        (link) => !used[link.segment] && link.key !== previous,
      );
      if (!next) return line;
      used[next.segment] = true;
      line.push(next.point);
      previous = current.key;
      current = next;
    }
    return line;
  };

  const lines: { points: ContourPoint[]; closed: boolean }[] = [];
  const keys = [...links.keys()];
  const starts = [
    ...keys.filter((key) => unusedDegree(key) === 1),
    ...keys.filter((key) => unusedDegree(key) > 0),
  ];
  for (const key of starts) {
    if (unusedDegree(key) === 0) continue;
    const line = trace(key);
    if (line.length < 2) continue;
    const closed = pointKey(line[0]!) === pointKey(line[line.length - 1]!);
    lines.push({ points: line, closed });
  }
  return lines;
}

/** Marching squares over a row-major yield grid. `level` is percent per annum. */
export function marchContours(
  yields: ArrayLike<number>,
  timeCount: number,
  maturityCount: number,
  levels: readonly number[],
): ContourLine[] {
  if (timeCount < 2 || maturityCount < 2) return [];
  const lines: ContourLine[] = [];
  for (const level of levels) {
    const segments: Segment[] = [];
    for (let timeIndex = 0; timeIndex < timeCount - 1; timeIndex += 1) {
      for (let maturityIndex = 0; maturityIndex < maturityCount - 1; maturityIndex += 1) {
        const v00 = yields[timeIndex * maturityCount + maturityIndex] ?? 0;
        const v10 = yields[(timeIndex + 1) * maturityCount + maturityIndex] ?? 0;
        const v01 = yields[timeIndex * maturityCount + maturityIndex + 1] ?? 0;
        const v11 = yields[(timeIndex + 1) * maturityCount + maturityIndex + 1] ?? 0;
        if (
          !Number.isFinite(v00) ||
          !Number.isFinite(v10) ||
          !Number.isFinite(v01) ||
          !Number.isFinite(v11)
        ) {
          continue;
        }
        segments.push(...cellSegments(v00, v10, v11, v01, level, timeIndex, maturityIndex));
      }
    }
    for (const line of stitch(segments)) {
      lines.push({ level, points: line.points, closed: line.closed });
    }
  }
  return lines;
}

export interface ContourLabel {
  level: number;
  point: ContourPoint;
}

/** One label per even yield level, placed on the longest fragment inside the window. */
export function majorContourLabels(
  lines: readonly ContourLine[],
  window: TimeWindow,
  maturityCount: number,
): ContourLabel[] {
  const best = new Map<number, { point: ContourPoint; score: number }>();
  for (const line of lines) {
    if (!isMajorContour(line.level)) continue;
    const inside = line.points.filter((point) => {
      if (point.t < window.start || point.t > window.end) return false;
      const fraction = maturityCount <= 1 ? 0.5 : point.m / (maturityCount - 1);
      return fraction > 0.06 && fraction < 0.94;
    });
    if (inside.length < 2) continue;
    const slot = (Math.round(line.level / 2) % 4) / 4;
    const target = window.start + (window.end - window.start) * (0.18 + slot * 0.64);
    let chosen = inside[0];
    let distance = Number.POSITIVE_INFINITY;
    for (const point of inside) {
      const next = Math.abs(point.t - target);
      if (next < distance) {
        distance = next;
        chosen = point;
      }
    }
    if (!chosen) continue;
    const current = best.get(line.level);
    if (!current || inside.length > current.score) {
      best.set(line.level, { point: chosen, score: inside.length });
    }
  }
  return [...best.entries()]
    .map(([level, value]) => ({ level, point: value.point }))
    .sort((left, right) => left.level - right.level);
}

export function sampleCurve(
  dataset: YieldCurveDataset,
  dateIndex: number,
  maturityMonths: number,
): PlanSample {
  const snapshot = dataset.snapshots[dateIndex];
  if (!snapshot) throw new Error(`No snapshot at index ${dateIndex}`);
  const knots = dataset.maturityMonths;
  if (!dataset.isSynthetic) {
    const yieldPct = sampleYield(knots, snapshot, maturityMonths);
    const onTenor = knots.some((months) => Math.abs(months - maturityMonths) < 1e-4);
    const spread = read2s10s(snapshot);
    const provenance: SampleProvenance =
      yieldPct === null ? "not-published" : onTenor ? "official-print" : "interpolated-tenor";
    return {
      date: snapshot.date,
      dateIndex,
      maturityMonths,
      yieldPct: yieldPct ?? Number.NaN,
      spread2s10sPct: spread ?? Number.NaN,
      spreadBp: spread === null ? Number.NaN : spreadToBasisPoints(spread),
      inverted: spread !== null && spread < 0,
      provenance,
      sourceType: yieldPct !== null && onTenor ? "observed" : "interpolated",
    };
  }
  const knotYields = knots.map((months) => requireYield(snapshot, months));
  const yieldPct = yieldAlongLogMaturity(maturityMonths, knots, knotYields);
  const sourceType = snapshot.observations[0]?.sourceType ?? "interpolated";
  const onTenor = knots.some((months) => Math.abs(months - maturityMonths) < 1e-4);
  let provenance: SampleProvenance;
  if (onTenor && sourceType === "observed") provenance = "model-anchor";
  else if (onTenor) provenance = "interpolated-month";
  else if (sourceType === "observed") provenance = "interpolated-tenor";
  else provenance = "interpolated-month-and-tenor";
  const spread = spread2s10sPct(snapshot);
  return {
    date: snapshot.date,
    dateIndex,
    maturityMonths,
    yieldPct,
    spread2s10sPct: spread,
    spreadBp: spreadToBasisPoints(spread),
    inverted: isInverted2s10s(snapshot),
    provenance,
    sourceType,
  };
}

export function provenanceLabel(provenance: SampleProvenance): string {
  switch (provenance) {
    case "model-anchor":
      return "Model anchor";
    case "interpolated-month":
      return "Interpolated month";
    case "interpolated-tenor":
      return "Interpolated between tenors";
    case "interpolated-month-and-tenor":
      return "Interpolated month, between tenors";
    case "official-print":
      return "Official print";
    case "not-published":
      return "Not published";
    default: {
      const exhaustive: never = provenance;
      return exhaustive;
    }
  }
}

/**
 * Map a pointer inside the plot to a date and maturity.
 * x = 0 is the window start, x = 1 the window end.
 * y = 0 is the longest maturity (top), y = 1 the shortest (bottom).
 */
export function hitFromPlotFractions(
  field: PlanField,
  window: TimeWindow,
  xFraction: number,
  yFractionFromTop: number,
  knots: readonly number[],
): PlotHit {
  const x = Math.min(1, Math.max(0, xFraction));
  const y = Math.min(1, Math.max(0, yFractionFromTop));
  const span = window.end - window.start;
  const time = span === 0 ? window.start : window.start + x * span;
  const dateIndex = Math.min(window.end, Math.max(window.start, Math.round(time)));
  const minMonths = field.maturityMonths[0];
  const maxMonths = field.maturityMonths[field.maturityCount - 1];
  if (minMonths === undefined || maxMonths === undefined) {
    throw new Error("Plan field has no maturities");
  }
  const months = fractionToMaturity(1 - y, minMonths, maxMonths);
  return {
    dateIndex,
    maturityMonths: snapMaturityMonths(months, knots, minMonths, maxMonths),
  };
}

export function compareDates(
  dataset: YieldCurveDataset,
  primaryIndex: number,
  comparisonIndex: number,
): CurveComparison {
  const primary = dataset.snapshots[primaryIndex];
  const comparison = dataset.snapshots[comparisonIndex];
  if (!primary || !comparison) throw new Error("Comparison date is outside the dataset");
  const tenors = dataset.maturityMonths.flatMap((maturityMonths) => {
    const primaryObservation = observationAt(primary, maturityMonths);
    const comparisonObservation = observationAt(comparison, maturityMonths);
    if (!primaryObservation || !comparisonObservation) return [];
    const deltaPct = primaryObservation.yieldPct - comparisonObservation.yieldPct;
    return [
      {
        maturityMonths,
        primaryPct: primaryObservation.yieldPct,
        comparisonPct: comparisonObservation.yieldPct,
        deltaPct,
        deltaBp: Math.round(deltaPct * 100),
      },
    ];
  });
  const primarySpread = read2s10s(primary);
  const comparisonSpread = read2s10s(comparison);
  const primarySpreadPct = primarySpread ?? Number.NaN;
  const comparisonSpreadPct = comparisonSpread ?? Number.NaN;
  const spreadDeltaPct = primarySpreadPct - comparisonSpreadPct;
  return {
    primaryDate: primary.date,
    comparisonDate: comparison.date,
    tenors,
    primarySpreadPct,
    comparisonSpreadPct,
    spreadDeltaPct,
    spreadDeltaBp: Math.round(spreadDeltaPct * 100),
  };
}

function band(dataset: YieldCurveDataset, startIndex: number, endIndex: number): InversionBand {
  const start = dataset.snapshots[startIndex];
  const end = dataset.snapshots[endIndex];
  if (!start || !end) throw new Error("Inversion band is outside the dataset");
  return {
    startIndex,
    endIndex,
    startDate: start.date,
    endDate: end.date,
    monthCount: endIndex - startIndex + 1,
  };
}

/** Contiguous months where the 2-year yield is strictly above the 10-year. */
export function inversionBands(dataset: YieldCurveDataset): InversionBand[] {
  const bands: InversionBand[] = [];
  let start: number | null = null;
  dataset.snapshots.forEach((snapshot, index) => {
    const spread = read2s10s(snapshot);
    const hot = spread !== null && spread < 0;
    if (hot && start === null) start = index;
    if (!hot && start !== null) {
      bands.push(band(dataset, start, index - 1));
      start = null;
    }
  });
  if (start !== null) bands.push(band(dataset, start, dataset.snapshots.length - 1));
  return bands;
}

export function bandContaining(
  bands: readonly InversionBand[],
  dateIndex: number,
): InversionBand | null {
  return bands.find((item) => item.startIndex <= dateIndex && dateIndex <= item.endIndex) ?? null;
}

export function clampTimeWindow(start: number, end: number, length: number): TimeWindow {
  if (length < 1) throw new Error("Cannot window an empty series");
  let left = Math.round(Math.min(start, end));
  let right = Math.round(Math.max(start, end));
  left = Math.max(0, Math.min(length - 1, left));
  right = Math.max(0, Math.min(length - 1, right));
  if (right - left < MIN_WINDOW_SPAN) {
    if (left + MIN_WINDOW_SPAN <= length - 1) right = left + MIN_WINDOW_SPAN;
    else left = Math.max(0, right - MIN_WINDOW_SPAN);
  }
  return { start: left, end: right };
}

/** 0 at the window's first month, 1 at its last. A single month sits in the center. */
export function indexToFraction(index: number, window: TimeWindow): number {
  const span = window.end - window.start;
  if (span === 0) return 0.5;
  return (index - window.start) / span;
}

export function panTimeWindow(window: TimeWindow, nextStart: number, length: number): TimeWindow {
  const span = window.end - window.start;
  let start = Math.round(nextStart);
  let end = start + span;
  if (start < 0) {
    start = 0;
    end = span;
  }
  if (end > length - 1) {
    end = length - 1;
    start = end - span;
  }
  return { start: Math.max(0, start), end: Math.min(length - 1, end) };
}

export function fullTimeWindow(length: number): TimeWindow {
  return { start: 0, end: Math.max(0, length - 1) };
}

export function windowForRegime(dataset: YieldCurveDataset, regimeId: string): TimeWindow {
  const regime = regimeById(dataset, regimeId);
  return {
    start: indexOfDate(dataset, regime.start),
    end: indexOfDate(dataset, regime.end),
  };
}

export interface TimeTick {
  index: number;
  label: string;
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/** Year or month labels that fall inside the window. */
export function timeAxisTicks(dates: readonly string[], window: TimeWindow): TimeTick[] {
  const span = window.end - window.start;
  const ticks: TimeTick[] = [];
  const seen = new Set<string>();
  for (let index = window.start; index <= window.end; index += 1) {
    const date = dates[index];
    if (!date) continue;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
    if (!match) continue;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = match[3];
    let label: string | null = null;
    let bucket: string | null = null;
    if (span > 180) {
      if (month === 1 && year % 5 === 0) {
        label = String(year);
        bucket = label;
      }
    } else if (span > 48) {
      if (month === 1) {
        label = String(year);
        bucket = label;
      }
    } else if (span > 8) {
      if (month === 1 || month === 4 || month === 7 || month === 10) {
        label = span > 24 ? `${MONTHS[month - 1] ?? ""} ${year}` : `${MONTHS[month - 1] ?? ""}`;
        bucket = `${year}-${month}`;
      }
    } else if (day === "01") {
      label = MONTHS[month - 1] ?? null;
      bucket = `${year}-${month}`;
    } else {
      label = String(Number(day));
      bucket = date;
    }
    if (label && bucket && !seen.has(bucket)) {
      seen.add(bucket);
      ticks.push({ index, label });
    }
  }
  return ticks;
}

/**
 * Shared vertical scale for the curve panels. The ceiling steps up so a low
 * comparison stays readable, and both dates always use the same ceiling.
 */
export function sharedYieldCeiling(peaks: readonly number[]): number {
  const peak = peaks.length === 0 ? 1 : Math.max(1, ...peaks);
  if (peak <= 4) return 4;
  if (peak <= 6) return 6;
  if (peak <= 8) return 8;
  if (peak <= 12) return 12;
  return 18;
}

export function presetById(id: HypsometricPresetId): (typeof HYPSOMETRIC_PRESETS)[number] {
  const preset = HYPSOMETRIC_PRESETS.find((item) => item.id === id);
  if (!preset) throw new Error(`Unknown hypsometric preset ${id}`);
  return preset;
}
