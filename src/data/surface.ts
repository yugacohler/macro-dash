import { TEN_YEAR_MONTHS, TWO_YEAR_MONTHS, observationAt, requireYield } from "./curveMath";
import { sampleYield } from "./curveGaps";
import type { YieldCurveDataset } from "./types";

/**
 * World layout of the yield terrain.
 *
 * - X is observation time, linear in months, centered on the sample.
 * - Y is yield, linear in percent per annum. Height is the primary encoding.
 * - Z is maturity, logarithmic in months, so the standard tenors stay readable.
 *   The log axis changes spacing, not the yield value.
 */
export const SURFACE_LAYOUT = {
  timeSpan: 30,
  maturitySpan: 9,
  yieldScale: 0.48,
} as const;

/** How many log-maturity steps are inserted between each standard tenor. */
export const MATURITY_INTERVALS = 4;

/**
 * Authored sRGB stops for yield. The shader linearizes these before lighting.
 * Color repeats yield; it does not encode inversion. Inversion is a separate
 * attribute drawn as a magenta filament.
 */
export const YIELD_COLOR_STOPS: readonly {
  yieldPct: number;
  rgb: readonly [number, number, number];
}[] = [
  { yieldPct: 0, rgb: [0.07, 0.14, 0.34] },
  { yieldPct: 2, rgb: [0.05, 0.36, 0.5] },
  { yieldPct: 4, rgb: [0.18, 0.58, 0.54] },
  { yieldPct: 7, rgb: [0.86, 0.7, 0.38] },
  { yieldPct: 10, rgb: [0.92, 0.48, 0.22] },
  { yieldPct: 14, rgb: [0.98, 0.73, 0.42] },
  { yieldPct: 18, rgb: [1, 0.9, 0.74] },
];

export interface SurfaceMesh {
  timeCount: number;
  maturityCount: number;
  dates: readonly string[];
  maturityMonths: readonly number[];
  /** xyz triplets, length timeCount * maturityCount * 3. */
  positions: Float32Array;
  /** sRGB triplets, same vertex order as positions. */
  colors: Float32Array;
  yields: Float32Array;
  /** 0–1 filament weight. See {@link segmentInversion}. */
  inversion: Float32Array;
  /** 1 when the vertex is a real sample. 0 is a gap and is not indexed. */
  present: Uint8Array;
  indices: Uint32Array;
}

export function timeToX(timeIndex: number, timeCount: number): number {
  if (timeCount <= 1) return 0;
  const t = timeIndex / (timeCount - 1);
  return (t - 0.5) * SURFACE_LAYOUT.timeSpan;
}

export function maturityToZ(maturityMonths: number, minMonths: number, maxMonths: number): number {
  const logMin = Math.log(minMonths);
  const logMax = Math.log(maxMonths);
  const t = (Math.log(maturityMonths) - logMin) / (logMax - logMin);
  return (t - 0.5) * SURFACE_LAYOUT.maturitySpan;
}

export function yieldToY(yieldPct: number): number {
  return yieldPct * SURFACE_LAYOUT.yieldScale;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Smooth sRGB sample of the yield ramp. Inversion is intentionally ignored. */
export function yieldToColor(yieldPct: number): [number, number, number] {
  const first = YIELD_COLOR_STOPS[0];
  const last = YIELD_COLOR_STOPS[YIELD_COLOR_STOPS.length - 1];
  if (!first || !last) {
    throw new Error("Yield color ramp is empty");
  }
  if (yieldPct <= first.yieldPct) return [first.rgb[0], first.rgb[1], first.rgb[2]];
  if (yieldPct >= last.yieldPct) return [last.rgb[0], last.rgb[1], last.rgb[2]];

  for (let index = 0; index < YIELD_COLOR_STOPS.length - 1; index += 1) {
    const left = YIELD_COLOR_STOPS[index];
    const right = YIELD_COLOR_STOPS[index + 1];
    if (!left || !right) continue;
    if (yieldPct <= right.yieldPct) {
      const span = right.yieldPct - left.yieldPct;
      const t = span === 0 ? 0 : (yieldPct - left.yieldPct) / span;
      const smooth = t * t * (3 - 2 * t);
      return [
        lerp(left.rgb[0], right.rgb[0], smooth),
        lerp(left.rgb[1], right.rgb[1], smooth),
        lerp(left.rgb[2], right.rgb[2], smooth),
      ];
    }
  }

  return [last.rgb[0], last.rgb[1], last.rgb[2]];
}

/**
 * Filament weight for one vertex.
 *
 * Zero unless the curve is inverted (2-year > 10-year). On an inverted curve,
 * tenors at or inside the 10-year glow in proportion to how far their yield
 * sits above the 10-year, saturating at the 2-year's excess. Tenors longer
 * than the 10-year stay on the yield palette: the long bond is not the
 * inverted segment.
 */
export function segmentInversion(
  yieldPct: number,
  maturityMonths: number,
  twoYearPct: number,
  tenYearPct: number,
): number {
  if (twoYearPct <= tenYearPct) return 0;
  if (maturityMonths > TEN_YEAR_MONTHS) return 0;
  const excess = twoYearPct - tenYearPct;
  const above = yieldPct - tenYearPct;
  if (above <= 0 || excess <= 0) return 0;
  return clamp01(above / excess);
}

export function resampleLogMaturities(maturities: readonly number[], intervals: number): number[] {
  if (intervals < 1) throw new Error("Maturity intervals must be at least 1");
  if (maturities.length < 2) return [...maturities];
  const sampled: number[] = [];
  for (let index = 0; index < maturities.length - 1; index += 1) {
    const left = maturities[index];
    const right = maturities[index + 1];
    if (left === undefined || right === undefined) continue;
    const logLeft = Math.log(left);
    const logRight = Math.log(right);
    for (let step = 0; step < intervals; step += 1) {
      const t = step / intervals;
      sampled.push(t === 0 ? left : Math.exp(logLeft + (logRight - logLeft) * t));
    }
  }
  const end = maturities[maturities.length - 1];
  if (end !== undefined) sampled.push(end);
  return sampled;
}

/** Linear yield in log-maturity between the standard tenors. */
export function yieldAlongLogMaturity(
  maturityMonths: number,
  knots: readonly number[],
  yields: readonly number[],
): number {
  if (knots.length !== yields.length || knots.length < 2) {
    throw new Error("Yield curve knots are incomplete");
  }
  const firstKnot = knots[0];
  const firstYield = yields[0];
  const lastKnot = knots[knots.length - 1];
  const lastYield = yields[yields.length - 1];
  if (
    firstKnot === undefined ||
    firstYield === undefined ||
    lastKnot === undefined ||
    lastYield === undefined
  ) {
    throw new Error("Yield curve knots are incomplete");
  }
  if (maturityMonths <= firstKnot) return firstYield;
  if (maturityMonths >= lastKnot) return lastYield;

  for (let index = 0; index < knots.length - 1; index += 1) {
    const left = knots[index];
    const right = knots[index + 1];
    const leftYield = yields[index];
    const rightYield = yields[index + 1];
    if (
      left === undefined ||
      right === undefined ||
      leftYield === undefined ||
      rightYield === undefined
    ) {
      continue;
    }
    if (maturityMonths <= right) {
      const t = Math.log(maturityMonths / left) / Math.log(right / left);
      return leftYield + (rightYield - leftYield) * t;
    }
  }

  return lastYield;
}

export interface SurfaceGrid {
  dates: readonly string[];
  maturityMonths: readonly number[];
  yieldPct: ArrayLike<number>;
  inversion: ArrayLike<number>;
}

/**
 * Build an indexed triangle mesh.
 * Vertex `t * maturityCount + m` is date `t`, maturity sample `m`.
 * Triangle winding points the geometric normal upward (+Y) so the terrain
 * faces the camera.
 */
export function buildSurfaceMesh(grid: SurfaceGrid): SurfaceMesh {
  const timeCount = grid.dates.length;
  const maturityCount = grid.maturityMonths.length;
  const count = timeCount * maturityCount;
  if (grid.yieldPct.length !== count || grid.inversion.length !== count) {
    throw new Error("Surface grid arrays do not match the date and maturity dimensions");
  }
  const minMonths = grid.maturityMonths[0];
  const maxMonths = grid.maturityMonths[maturityCount - 1];
  if (minMonths === undefined || maxMonths === undefined) {
    throw new Error("Surface grid has no maturities");
  }

  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const yields = new Float32Array(count);
  const inversion = new Float32Array(count);
  const present = new Uint8Array(count);

  for (let timeIndex = 0; timeIndex < timeCount; timeIndex += 1) {
    const x = timeToX(timeIndex, timeCount);
    for (let maturityIndex = 0; maturityIndex < maturityCount; maturityIndex += 1) {
      const vertex = timeIndex * maturityCount + maturityIndex;
      const raw = grid.yieldPct[vertex] ?? 0;
      const finite = Number.isFinite(raw);
      const yieldPct = finite ? raw : 0;
      const weight = finite ? (grid.inversion[vertex] ?? 0) : 0;
      const months = grid.maturityMonths[maturityIndex] ?? minMonths;
      const [red, green, blue] = yieldToColor(yieldPct);
      positions[vertex * 3] = finite ? x : 0;
      positions[vertex * 3 + 1] = finite ? yieldToY(yieldPct) : 0;
      positions[vertex * 3 + 2] = finite ? maturityToZ(months, minMonths, maxMonths) : 0;
      colors[vertex * 3] = red;
      colors[vertex * 3 + 1] = green;
      colors[vertex * 3 + 2] = blue;
      yields[vertex] = finite ? yieldPct : Number.NaN;
      inversion[vertex] = weight;
      present[vertex] = finite ? 1 : 0;
    }
  }

  const quadsX = Math.max(0, timeCount - 1);
  const quadsZ = Math.max(0, maturityCount - 1);
  const indices: number[] = [];
  for (let timeIndex = 0; timeIndex < quadsX; timeIndex += 1) {
    for (let maturityIndex = 0; maturityIndex < quadsZ; maturityIndex += 1) {
      const i00 = timeIndex * maturityCount + maturityIndex;
      const i01 = i00 + 1;
      const i10 = i00 + maturityCount;
      const i11 = i10 + 1;
      if (present[i00] !== 1 || present[i01] !== 1 || present[i10] !== 1 || present[i11] !== 1) {
        continue;
      }
      indices.push(i00, i01, i10, i10, i01, i11);
    }
  }

  return {
    timeCount,
    maturityCount,
    dates: grid.dates,
    maturityMonths: grid.maturityMonths,
    positions,
    colors,
    yields,
    inversion,
    present,
    indices: new Uint32Array(indices),
  };
}

export function surfaceFromDataset(dataset: YieldCurveDataset): SurfaceMesh {
  const knots = dataset.maturityMonths;
  const maturityMonths = resampleLogMaturities(knots, MATURITY_INTERVALS);
  const timeCount = dataset.snapshots.length;
  const maturityCount = maturityMonths.length;
  const yieldPct = new Float32Array(timeCount * maturityCount);
  const inversion = new Float32Array(timeCount * maturityCount);
  const dates = dataset.snapshots.map((snapshot) => snapshot.date);

  for (let timeIndex = 0; timeIndex < timeCount; timeIndex += 1) {
    const snapshot = dataset.snapshots[timeIndex];
    if (!snapshot) continue;
    if (dataset.isSynthetic) {
      const twoYear = requireYield(snapshot, TWO_YEAR_MONTHS);
      const tenYear = requireYield(snapshot, TEN_YEAR_MONTHS);
      const knotYields = knots.map((months) => requireYield(snapshot, months));
      for (let maturityIndex = 0; maturityIndex < maturityCount; maturityIndex += 1) {
        const months = maturityMonths[maturityIndex];
        if (months === undefined) continue;
        const yieldValue = yieldAlongLogMaturity(months, knots, knotYields);
        const vertex = timeIndex * maturityCount + maturityIndex;
        yieldPct[vertex] = yieldValue;
        inversion[vertex] = segmentInversion(yieldValue, months, twoYear, tenYear);
      }
      continue;
    }

    const twoYear = observationAt(snapshot, TWO_YEAR_MONTHS);
    const tenYear = observationAt(snapshot, TEN_YEAR_MONTHS);
    for (let maturityIndex = 0; maturityIndex < maturityCount; maturityIndex += 1) {
      const months = maturityMonths[maturityIndex];
      if (months === undefined) continue;
      const yieldValue = sampleYield(knots, snapshot, months);
      const vertex = timeIndex * maturityCount + maturityIndex;
      if (yieldValue === null) {
        yieldPct[vertex] = Number.NaN;
        inversion[vertex] = 0;
        continue;
      }
      yieldPct[vertex] = yieldValue;
      inversion[vertex] =
        twoYear && tenYear
          ? segmentInversion(yieldValue, months, twoYear.yieldPct, tenYear.yieldPct)
          : 0;
    }
  }

  return buildSurfaceMesh({ dates, maturityMonths, yieldPct, inversion });
}
