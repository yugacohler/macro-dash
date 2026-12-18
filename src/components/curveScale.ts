/**
 * Fixed yield domain for the flagship cross-section.
 *
 * The axis does not follow the frame. A scale that refits every played
 * print would make a quiet month look like a spike. Official par yields in
 * the committed snapshot run from 0 to 9.18 (30-year, 1990-09-24). 0–10%
 * holds that peak with a little headroom and is the round ceiling above it.
 * The synthetic series includes an authored 16.3% anchor, so that mode keeps
 * 0–18%. The terrain color ramp stays 0–16% either way; this is only the
 * chart's vertical axis.
 */

export const OFFICIAL_CURVE_Y_MAX = 10;
export const OFFICIAL_CURVE_TICKS = [0, 2, 4, 6, 8, 10] as const;

export const SYNTHETIC_CURVE_Y_MAX = 18;
export const SYNTHETIC_CURVE_TICKS = [0, 5, 10, 15] as const;

export function curveYieldDomain(synthetic: boolean): { max: number; ticks: readonly number[] } {
  if (synthetic) return { max: SYNTHETIC_CURVE_Y_MAX, ticks: SYNTHETIC_CURVE_TICKS };
  return { max: OFFICIAL_CURVE_Y_MAX, ticks: OFFICIAL_CURVE_TICKS };
}

/** Plot Y. Zero sits on the baseline. `max` sits on the top gridline. */
export function curveYieldY(
  yieldPct: number,
  max: number,
  plot: { top: number; height: number },
): number {
  const ceiling = max > 0 ? max : 1;
  const t = Math.min(ceiling, Math.max(0, yieldPct)) / ceiling;
  return plot.top + (1 - t) * plot.height;
}
