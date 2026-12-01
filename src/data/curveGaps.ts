import { observationAt } from "./curveMath.ts";
import type { YieldCurveSnapshot, YieldObservation } from "./types.ts";

export const NOT_PUBLISHED = "Not published";

/**
 * Yield at one maturity on one curve.
 *
 * An official tenor that was published returns that print.
 * A point strictly between two neighboring grid tenors returns a log-linear
 * bridge only when both neighbors were published. That bridge is a picture,
 * not a Treasury print.
 * A missing tenor, and every sample that would have to cross one, returns null.
 * Nothing here zero-fills or extrapolates into a gap.
 */
export function sampleYield(
  grid: readonly number[],
  snapshot: YieldCurveSnapshot,
  maturityMonths: number,
): number | null {
  for (const knot of grid) {
    if (Math.abs(knot - maturityMonths) < 1e-6) {
      return observationAt(snapshot, knot)?.yieldPct ?? null;
    }
  }

  for (let index = 0; index < grid.length - 1; index += 1) {
    const left = grid[index];
    const right = grid[index + 1];
    if (left === undefined || right === undefined) continue;
    if (maturityMonths <= left || maturityMonths >= right) continue;
    const leftYield = observationAt(snapshot, left);
    const rightYield = observationAt(snapshot, right);
    if (!leftYield || !rightYield) return null;
    const span = Math.log(right / left);
    if (span === 0) return null;
    const t = Math.log(maturityMonths / left) / span;
    return leftYield.yieldPct + (rightYield.yieldPct - leftYield.yieldPct) * t;
  }

  return null;
}

/** Consecutive published tenors that are neighbors on the dataset grid. */
export function adjacentPublishedPairs(
  grid: readonly number[],
  snapshot: YieldCurveSnapshot,
): readonly (readonly [YieldObservation, YieldObservation])[] {
  const pairs: (readonly [YieldObservation, YieldObservation])[] = [];
  for (let index = 0; index < grid.length - 1; index += 1) {
    const leftMonths = grid[index];
    const rightMonths = grid[index + 1];
    if (leftMonths === undefined || rightMonths === undefined) continue;
    const left = observationAt(snapshot, leftMonths);
    const right = observationAt(snapshot, rightMonths);
    if (!left || !right) continue;
    pairs.push([left, right]);
  }
  return pairs;
}
