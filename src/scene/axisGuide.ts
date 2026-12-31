import type { YieldCurveDataset } from "../data/types";
import { SURFACE_LAYOUT, maturityToZ, timeToX, yieldToY } from "../data/surface";

/**
 * Titles and tick layout for the yield terrain.
 *
 * X is the date, Z is logarithmic maturity, Y is yield in percent per annum.
 * Tick positions use the same `yieldToY` scale as the mesh. Nothing here
 * rescales a yield to fit the label. Each title sits on its axis: date on
 * the near lip, maturity on the recent edge, yield beside the height staff.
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
  const top = yieldToY(topPct);
  // Stacked just above the top tick, on the staff, so a side view does not
  // land the words on the numeral.
  const z = anchor.z - 0.7;
  return {
    title: {
      text: AXIS_TITLES.yield,
      x: anchor.x,
      y: top + 1.05,
      z,
    },
    unit: {
      text: AXIS_TITLES.yieldUnit,
      x: anchor.x,
      y: top + 0.48,
      z,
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
 * The default camera sits on the long-maturity side, so that lip is the
 * near edge. The date rule runs along it, on the plinth, and the title
 * sits just in front of the rule between the decade ticks.
 */
export function dateAxisRule(timeCount: number): { x0: number; x1: number; y: number; z: number } {
  const count = Math.max(timeCount, 1);
  return {
    x0: timeToX(0, count),
    x1: timeToX(Math.max(count - 1, 0), count),
    y: 0.05,
    z: SURFACE_LAYOUT.maturitySpan / 2 + 0.22,
  };
}

export function dateAxisTitle(timeCount: number): AxisPoint {
  const count = Math.max(timeCount, 1);
  const index = Math.round((count - 1) * 0.38);
  const rule = dateAxisRule(count);
  return {
    text: AXIS_TITLES.date,
    x: timeToX(index, count),
    y: 0.42,
    z: rule.z + 0.28,
  };
}

/**
 * Maturity runs along the recent edge. The title pair sits at the near
 * end of that edge, past the longest tenor, on the same rule.
 */
export function maturityAxisRule(timeCount: number): {
  x: number;
  y: number;
  z0: number;
  z1: number;
} {
  const count = Math.max(timeCount, 1);
  return {
    x: timeToX(Math.max(count - 1, 0), count) + 0.28,
    y: 0.05,
    z0: -SURFACE_LAYOUT.maturitySpan / 2,
    z1: SURFACE_LAYOUT.maturitySpan / 2 + 4.7,
  };
}

export function maturityAxisTitle(timeCount: number): { title: AxisPoint; scale: AxisPoint } {
  const rule = maturityAxisRule(timeCount);
  const x = rule.x + 0.62;
  return {
    title: {
      text: AXIS_TITLES.maturity,
      x,
      y: 0.42,
      z: rule.z1 - 0.2,
    },
    scale: {
      text: AXIS_TITLES.maturityScale,
      x,
      y: 0.42,
      z: rule.z1 - 2.65,
    },
  };
}

const AXIS_DECADES = [
  "1980-01-01",
  "1990-01-01",
  "2000-01-01",
  "2010-01-01",
  "2020-01-01",
] as const;

/** Decade years on the near lip, sitting on the date rule. */
export function yearAxisLabels(dates: readonly string[]): AxisPoint[] {
  const count = dates.length;
  if (count === 0) return [];
  const rule = dateAxisRule(count);
  const labels: AxisPoint[] = [];
  for (const date of AXIS_DECADES) {
    let index = dates.indexOf(date);
    if (index < 0) index = dates.findIndex((item) => item.startsWith(date.slice(0, 4)));
    if (index < 0) continue;
    const x = timeToX(index, count);
    if (x < -9) continue;
    labels.push({ text: date.slice(0, 4), x, y: 0.42, z: rule.z + 0.28 });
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
 * Tenor names on the recent edge, just outside the mesh, at the height
 * of the maturity rule. They name that edge rather than hovering over it.
 */
export function tenorAxisLabels(
  minMonths: number,
  maxMonths: number,
  timeCount: number,
): AxisPoint[] {
  const count = Math.max(timeCount, 1);
  const rule = maturityAxisRule(count);
  return READABLE_TENORS.filter(
    (tenor) => tenor.months + 1e-6 >= minMonths && tenor.months - 1e-6 <= maxMonths,
  ).map((tenor) => ({
    text: tenor.label,
    x: rule.x + 0.48,
    y: 0.42,
    z: maturityToZ(tenor.months, minMonths, maxMonths),
  }));
}
