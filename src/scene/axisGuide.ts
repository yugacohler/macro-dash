import type { YieldCurveDataset } from "../data/types";
import { SURFACE_LAYOUT, maturityToZ, timeToX, yieldToY } from "../data/surface";

/**
 * Titles and tick layout for the yield terrain.
 *
 * X is the date, Z is logarithmic maturity, Y is yield in percent per annum.
 * Tick positions use the same `yieldToY` scale as the mesh. Nothing here
 * rescales a yield to fit the label.
 */

export const AXIS_TITLES = {
  date: "DATE",
  maturity: "MATURITY",
  maturityScale: "LOG SCALE",
  yield: "YIELD",
  yieldUnit: "% PER ANNUM",
} as const;

export interface AxisPoint {
  text: string;
  x: number;
  y: number;
  z: number;
}

/** Even percent ticks from 0 through a round ceiling at or above the data. */
export function yieldAxisTicks(maxYieldPct: number): number[] {
  const finite = Number.isFinite(maxYieldPct) ? Math.max(0, maxYieldPct) : 0;
  const cap = Math.max(4, Math.ceil(finite / 4) * 4);
  const ticks: number[] = [];
  for (let value = 0; value <= cap; value += 4) ticks.push(value);
  return ticks;
}

export function maxObservedYield(dataset: YieldCurveDataset): number {
  let max = 0;
  for (const snapshot of dataset.snapshots) {
    for (const observation of snapshot.observations) {
      if (observation.yieldPct > max) max = observation.yieldPct;
    }
  }
  return max;
}

/**
 * The yield staff stands just off the short-maturity edge of the active
 * column, outside the mesh, so it reads as the height scale of that slice.
 */
export function yieldAxisAnchor(timeIndex: number, timeCount: number): { x: number; z: number } {
  const count = Math.max(timeCount, 1);
  const index = Math.min(Math.max(timeIndex, 0), count - 1);
  return {
    x: timeToX(index, count),
    z: -SURFACE_LAYOUT.maturitySpan / 2 - 1.15,
  };
}

export function yieldTickLayout(
  timeIndex: number,
  timeCount: number,
  maxYieldPct: number,
): AxisPoint[] {
  const anchor = yieldAxisAnchor(timeIndex, timeCount);
  return yieldAxisTicks(maxYieldPct).map((pct) => ({
    text: String(pct),
    x: anchor.x,
    y: pct === 0 ? 0.28 : yieldToY(pct),
    z: anchor.z - 0.55,
  }));
}

export function yieldAxisTitle(
  timeIndex: number,
  timeCount: number,
  maxYieldPct: number,
): { title: AxisPoint; unit: AxisPoint } {
  const anchor = yieldAxisAnchor(timeIndex, timeCount);
  const ticks = yieldAxisTicks(maxYieldPct);
  const topPct = ticks[ticks.length - 1] ?? 4;
  return {
    title: {
      text: AXIS_TITLES.yield,
      x: anchor.x - 1.85,
      y: yieldToY(Math.max(topPct - 1.5, 2)),
      z: anchor.z - 0.15,
    },
    unit: {
      text: AXIS_TITLES.yieldUnit,
      x: anchor.x - 1.85,
      y: yieldToY(Math.max(topPct - 4, 0.8)),
      z: anchor.z - 0.15,
    },
  };
}

/** Staff segment, in world units, from the floor to the top tick. */
export function yieldStaffTop(maxYieldPct: number): number {
  const ticks = yieldAxisTicks(maxYieldPct);
  const top = ticks[ticks.length - 1] ?? 0;
  return yieldToY(top);
}

/**
 * Date title sits on the short-maturity edge, in the later half of the
 * sample, clear of the left placard on the default isometric framing.
 */
export function dateAxisTitle(timeCount: number): AxisPoint {
  const count = Math.max(timeCount, 1);
  const index = Math.round((count - 1) * 0.72);
  return {
    text: AXIS_TITLES.date,
    x: timeToX(index, count),
    y: 0.42,
    z: -SURFACE_LAYOUT.maturitySpan / 2 - 1.9,
  };
}

/**
 * Maturity title sits in the same open sky as the date title, beside it,
 * so the default isometric frame can read both.
 */
export function maturityAxisTitle(timeCount: number): { title: AxisPoint; scale: AxisPoint } {
  const date = dateAxisTitle(timeCount);
  return {
    title: { text: AXIS_TITLES.maturity, x: date.x - 2.2, y: 2.75, z: date.z },
    scale: { text: AXIS_TITLES.maturityScale, x: date.x + 2.2, y: 2.15, z: date.z },
  };
}

const AXIS_DECADES = [
  "1980-01-01",
  "1990-01-01",
  "2000-01-01",
  "2010-01-01",
  "2020-01-01",
] as const;

/** Decade years along the short-maturity edge, outside the mesh. */
export function yearAxisLabels(dates: readonly string[]): AxisPoint[] {
  const count = dates.length;
  if (count === 0) return [];
  const z = -SURFACE_LAYOUT.maturitySpan / 2 - 0.62;
  const labels: AxisPoint[] = [];
  for (const date of AXIS_DECADES) {
    let index = dates.indexOf(date);
    if (index < 0) index = dates.findIndex((item) => item.startsWith(date.slice(0, 4)));
    if (index < 0) continue;
    const x = timeToX(index, count);
    if (x < -9) continue;
    labels.push({ text: date.slice(0, 4), x, y: 1.65, z });
  }
  return labels;
}

const READABLE_TENORS: readonly { months: number; label: string }[] = [
  { months: 3, label: "3M" },
  { months: 24, label: "2Y" },
  { months: 120, label: "10Y" },
  { months: 360, label: "30Y" },
];

/**
 * A few tenor names, inset from the recent end so they stay inside the
 * default frame instead of past the clipped corner.
 */
export function tenorAxisLabels(
  minMonths: number,
  maxMonths: number,
  timeCount: number,
): AxisPoint[] {
  const count = Math.max(timeCount, 1);
  const x = timeToX(Math.max(count - 1, 0), count) - Math.min(2.6, SURFACE_LAYOUT.timeSpan / 4);
  return READABLE_TENORS.filter(
    (tenor) => tenor.months + 1e-6 >= minMonths && tenor.months - 1e-6 <= maxMonths,
  ).map((tenor) => ({
    text: tenor.label,
    x,
    y: 2.55,
    z: maturityToZ(tenor.months, minMonths, maxMonths),
  }));
}
