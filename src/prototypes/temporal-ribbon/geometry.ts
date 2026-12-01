import {
  isInverted2s10s,
  requireYield,
  spread2s10sPct,
  TEN_YEAR_MONTHS,
  TWO_YEAR_MONTHS,
} from "../../data/curveMath";
import {
  MATURITY_INTERVALS,
  resampleLogMaturities,
  segmentInversion,
  yieldAlongLogMaturity,
} from "../../data/surface";
import type { YieldCurveDataset, YieldSourceType } from "../../data/types";

/**
 * Screen geometry for one curve in the trail.
 *
 * X is logarithmic maturity, so the standard tenors stay separable. The log
 * axis changes spacing, not the yield. Y is linear in percent per annum and
 * is clamped only for placement; the vertex keeps the true yield.
 *
 * Ghost curves are exact earlier snapshots. Yields are not blended between
 * months, and strokes are not offset to fake a ribbon of volume.
 */

export const RIBBON_Y_MAX = 18;
export const RIBBON_MATURITY_MIN = 3;
export const RIBBON_MATURITY_MAX = 360;

export interface PlotBox {
  width: number;
  height: number;
  padLeft: number;
  padRight: number;
  padTop: number;
  padBottom: number;
  compact: boolean;
}

export interface RibbonVertex {
  maturityMonths: number;
  /** True yield in percent per annum. Placement may clamp; this does not. */
  yieldPct: number;
  /** Filament weight. Same rule as the landscape. Zero past the 10-year. */
  inversion: number;
  /** Standard tenors can be inspected. Samples between them are display only. */
  inspectable: boolean;
  sourceType: YieldSourceType | null;
}

export interface RibbonCurve {
  date: string;
  index: number;
  regimeId: string;
  /** Months before the hero. Zero is the selected month. */
  ageMonths: number;
  hero: boolean;
  opacity: number;
  spread2s10sPct: number;
  inverted: boolean;
  twoYearPct: number;
  tenYearPct: number;
  vertices: readonly RibbonVertex[];
}

export interface RibbonSpan {
  maturity0: number;
  maturity1: number;
  yield0: number;
  yield1: number;
  midMaturity: number;
  midYield: number;
  inversion: number;
}

export interface RibbonInspection {
  date: string;
  index: number;
  maturityMonths: number;
  yieldPct: number;
  sourceType: YieldSourceType;
  spread2s10sPct: number;
  inverted: boolean;
  regimeId: string;
}

export function logMaturityT(
  maturityMonths: number,
  minMonths = RIBBON_MATURITY_MIN,
  maxMonths = RIBBON_MATURITY_MAX,
): number {
  if (!(maturityMonths > 0) || !(minMonths > 0) || maxMonths <= minMonths) return 0;
  if (maturityMonths <= minMonths) return 0;
  if (maturityMonths >= maxMonths) return 1;
  const logMin = Math.log(minMonths);
  const logMax = Math.log(maxMonths);
  return (Math.log(maturityMonths) - logMin) / (logMax - logMin);
}

export function plotBoxFor(width: number, height: number): PlotBox {
  const compact = width < 640;
  return {
    width: Math.max(1, width),
    height: Math.max(1, height),
    padLeft: compact ? 36 : 52,
    padRight: compact ? 12 : 20,
    padTop: compact ? 12 : 16,
    padBottom: compact ? 28 : 32,
    compact,
  };
}

export function maturityToPlotX(maturityMonths: number, box: PlotBox): number {
  const span = Math.max(0, box.width - box.padLeft - box.padRight);
  return box.padLeft + logMaturityT(maturityMonths) * span;
}

/** Screen Y. Zero yield sits on the baseline. {@link RIBBON_Y_MAX} sits at the top. */
export function yieldToPlotY(yieldPct: number, box: PlotBox): number {
  const span = Math.max(0, box.height - box.padTop - box.padBottom);
  const t = Math.min(RIBBON_Y_MAX, Math.max(0, yieldPct)) / RIBBON_Y_MAX;
  return box.padTop + (1 - t) * span;
}

/**
 * Opacity of a curve `ageMonths` behind the hero.
 * Age 0 is the hero and is fully present. Older months fade toward a floor
 * so the far end of a long trail is still a line, not a disappearance.
 * The exponent is relative to the configured trail, so lengthening the
 * trail reveals older months instead of only stretching the same fade.
 */
export function trailOpacity(ageMonths: number, trailMonths: number): number {
  if (ageMonths <= 0) return 1;
  const span = Math.max(1, trailMonths);
  const t = Math.min(1, ageMonths / span);
  const eased = (1 - t) ** 0.8;
  return 0.2 + 0.55 * eased;
}

export function polylinePath(points: readonly { x: number; y: number }[]): string {
  if (points.length === 0) return "";
  return points
    .map((point, index) => {
      const command = index === 0 ? "M" : "L";
      return `${command}${point.x.toFixed(2)} ${point.y.toFixed(2)}`;
    })
    .join(" ");
}

function buildCurve(
  dataset: YieldCurveDataset,
  index: number,
  heroIndex: number,
  trailMonths: number,
): RibbonCurve {
  const snapshot = dataset.snapshots[index];
  if (!snapshot) throw new Error(`No snapshot at index ${index}`);
  const knots = dataset.maturityMonths;
  const knotYields = knots.map((months) => requireYield(snapshot, months));
  const sampled = resampleLogMaturities(knots, MATURITY_INTERVALS);
  const twoYearPct = requireYield(snapshot, TWO_YEAR_MONTHS);
  const tenYearPct = requireYield(snapshot, TEN_YEAR_MONTHS);
  const ageMonths = heroIndex - index;

  const vertices: RibbonVertex[] = sampled.map((maturityMonths) => {
    const observation = snapshot.observations.find(
      (item) => Math.abs(item.maturityMonths - maturityMonths) < 1e-6,
    );
    const yieldPct = observation
      ? observation.yieldPct
      : yieldAlongLogMaturity(maturityMonths, knots, knotYields);
    return {
      maturityMonths,
      yieldPct,
      inversion: segmentInversion(yieldPct, maturityMonths, twoYearPct, tenYearPct),
      inspectable: observation !== undefined,
      sourceType: observation ? observation.sourceType : null,
    };
  });

  return {
    date: snapshot.date,
    index,
    regimeId: snapshot.regimeId,
    ageMonths,
    hero: ageMonths === 0,
    opacity: trailOpacity(ageMonths, trailMonths),
    spread2s10sPct: spread2s10sPct(snapshot),
    inverted: isInverted2s10s(snapshot),
    twoYearPct,
    tenYearPct,
    vertices,
  };
}

/**
 * Curves from the oldest month in the trail through the hero.
 * `trailMonths` is how far back the ghosts reach. Every month in that window
 * is included, clamped at the start of the dataset. An empty dataset returns
 * an empty trail.
 */
export function sampleRibbonTrail(
  dataset: YieldCurveDataset,
  index: number,
  trailMonths: number,
): RibbonCurve[] {
  const length = dataset.snapshots.length;
  if (length === 0) return [];
  const heroIndex = clampPlotIndex(index, length);
  const months = Math.max(0, Math.floor(Number.isFinite(trailMonths) ? trailMonths : 0));
  const start = Math.max(0, heroIndex - months);
  const curves: RibbonCurve[] = [];
  for (let cursor = start; cursor <= heroIndex; cursor += 1) {
    curves.push(buildCurve(dataset, cursor, heroIndex, months));
  }
  return curves;
}

function clampPlotIndex(index: number, length: number): number {
  if (length <= 0) return 0;
  if (!Number.isFinite(index)) return 0;
  return Math.min(length - 1, Math.max(0, Math.round(index)));
}

export function spansForVertices(
  vertices: readonly RibbonVertex[],
  twoYearPct: number,
  tenYearPct: number,
): RibbonSpan[] {
  const spans: RibbonSpan[] = [];
  for (let index = 0; index < vertices.length - 1; index += 1) {
    const left = vertices[index];
    const right = vertices[index + 1];
    if (!left || !right) continue;
    const midMaturity = Math.exp(
      (Math.log(left.maturityMonths) + Math.log(right.maturityMonths)) / 2,
    );
    const midYield = (left.yieldPct + right.yieldPct) / 2;
    spans.push({
      maturity0: left.maturityMonths,
      maturity1: right.maturityMonths,
      yield0: left.yieldPct,
      yield1: right.yieldPct,
      midMaturity,
      midYield,
      inversion: segmentInversion(midYield, midMaturity, twoYearPct, tenYearPct),
    });
  }
  return spans;
}

export function spanUsesInversion(span: RibbonSpan): boolean {
  return span.inversion > 0 && span.midMaturity <= TEN_YEAR_MONTHS;
}

export function inspectionFromVertex(
  curve: RibbonCurve,
  vertex: RibbonVertex,
): RibbonInspection | null {
  if (!vertex.inspectable || !vertex.sourceType) return null;
  return {
    date: curve.date,
    index: curve.index,
    maturityMonths: vertex.maturityMonths,
    yieldPct: vertex.yieldPct,
    sourceType: vertex.sourceType,
    spread2s10sPct: curve.spread2s10sPct,
    inverted: curve.inverted,
    regimeId: curve.regimeId,
  };
}
