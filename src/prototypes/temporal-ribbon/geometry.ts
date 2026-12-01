import { sampleYield } from "../../data/curveGaps";
import {
  isInverted2s10s,
  observationAt,
  read2s10s,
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
  /**
   * False when this sample sits on an unpublished tenor and must not be drawn
   * or connected. Omitted means the sample is part of the curve.
   */
  drawn?: boolean;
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

export function maturityToPlotX(
  maturityMonths: number,
  box: PlotBox,
  minMonths = RIBBON_MATURITY_MIN,
  maxMonths = RIBBON_MATURITY_MAX,
): number {
  const span = Math.max(0, box.width - box.padLeft - box.padRight);
  return box.padLeft + logMaturityT(maturityMonths, minMonths, maxMonths) * span;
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

/** Split a curve wherever a tenor was not published, so the stroke does not bridge the gap. */
export function vertexRuns(vertices: readonly RibbonVertex[]): RibbonVertex[][] {
  const runs: RibbonVertex[][] = [];
  let current: RibbonVertex[] = [];
  for (const vertex of vertices) {
    if (vertex.drawn === false) {
      if (current.length > 0) runs.push(current);
      current = [];
      continue;
    }
    current.push(vertex);
  }
  if (current.length > 0) runs.push(current);
  return runs;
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
  const sampled = resampleLogMaturities(knots, MATURITY_INTERVALS);
  const ageMonths = heroIndex - index;

  if (!dataset.isSynthetic) {
    const twoYear = observationAt(snapshot, TWO_YEAR_MONTHS);
    const tenYear = observationAt(snapshot, TEN_YEAR_MONTHS);
    const twoYearPct = twoYear?.yieldPct ?? Number.NaN;
    const tenYearPct = tenYear?.yieldPct ?? Number.NaN;
    const spread = read2s10s(snapshot);
    const vertices: RibbonVertex[] = sampled.map((maturityMonths) => {
      const yieldPct = sampleYield(knots, snapshot, maturityMonths);
      const observation = snapshot.observations.find(
        (item) => Math.abs(item.maturityMonths - maturityMonths) < 1e-6,
      );
      if (yieldPct === null) {
        return {
          maturityMonths,
          yieldPct: 0,
          inversion: 0,
          inspectable: false,
          sourceType: null,
          drawn: false,
        };
      }
      return {
        maturityMonths,
        yieldPct,
        inversion:
          twoYear && tenYear
            ? segmentInversion(yieldPct, maturityMonths, twoYear.yieldPct, tenYear.yieldPct)
            : 0,
        inspectable: observation !== undefined,
        sourceType: observation ? observation.sourceType : null,
        drawn: true,
      };
    });
    return {
      date: snapshot.date,
      index,
      regimeId: snapshot.regimeId,
      ageMonths,
      hero: ageMonths === 0,
      opacity: trailOpacity(ageMonths, trailMonths),
      spread2s10sPct: spread ?? Number.NaN,
      inverted: spread !== null && spread < 0,
      twoYearPct,
      tenYearPct,
      vertices,
    };
  }

  const knotYields = knots.map((months) => requireYield(snapshot, months));
  const twoYearPct = requireYield(snapshot, TWO_YEAR_MONTHS);
  const tenYearPct = requireYield(snapshot, TEN_YEAR_MONTHS);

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
function shiftMonths(iso: string, delta: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return iso;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month - 1 + delta, day));
  const nextYear = utc.getUTCFullYear();
  const nextMonth = String(utc.getUTCMonth() + 1).padStart(2, "0");
  const nextDay = String(utc.getUTCDate()).padStart(2, "0");
  return `${nextYear}-${nextMonth}-${nextDay}`;
}

function monthsBetween(earlier: string, later: string): number {
  const left = /^(\d{4})-(\d{2})-(\d{2})$/.exec(earlier);
  const right = /^(\d{4})-(\d{2})-(\d{2})$/.exec(later);
  if (!left || !right) return 0;
  const years = Number(right[1]) - Number(left[1]);
  const months = Number(right[2]) - Number(left[2]);
  const days = (Number(right[3]) - Number(left[3])) / 31;
  return years * 12 + months + days;
}

/**
 * Daily series: the hero is the selected business day. Ghosts are earlier
 * business days, about one per month across the trail. Yields are not blended.
 */
function sampleDailyTrail(
  dataset: YieldCurveDataset,
  heroIndex: number,
  trailMonths: number,
): RibbonCurve[] {
  const hero = dataset.snapshots[heroIndex];
  if (!hero) return [];
  const months = Math.max(0, Math.floor(Number.isFinite(trailMonths) ? trailMonths : 0));
  if (months === 0) {
    const curve = buildCurve(dataset, heroIndex, heroIndex, 0);
    return [{ ...curve, ageMonths: 0, opacity: 1, hero: true }];
  }
  const startDate = shiftMonths(hero.date, -months);
  let start = 0;
  while (start < heroIndex && (dataset.snapshots[start]?.date ?? "") < startDate) start += 1;
  const span = heroIndex - start;
  const stride = Math.max(1, Math.round(span / months));
  const indexes: number[] = [];
  for (let cursor = start; cursor < heroIndex; cursor += stride) indexes.push(cursor);
  indexes.push(heroIndex);
  return indexes.map((cursor) => {
    const curve = buildCurve(dataset, cursor, heroIndex, months);
    const date = dataset.snapshots[cursor]?.date ?? hero.date;
    const age = cursor === heroIndex ? 0 : Math.max(0, monthsBetween(date, hero.date));
    return {
      ...curve,
      ageMonths: age,
      opacity: trailOpacity(age, months),
      hero: cursor === heroIndex,
    };
  });
}

export function sampleRibbonTrail(
  dataset: YieldCurveDataset,
  index: number,
  trailMonths: number,
): RibbonCurve[] {
  const length = dataset.snapshots.length;
  if (length === 0) return [];
  const heroIndex = clampPlotIndex(index, length);
  const months = Math.max(0, Math.floor(Number.isFinite(trailMonths) ? trailMonths : 0));
  if (!dataset.isSynthetic) return sampleDailyTrail(dataset, heroIndex, months);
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
    if (left.drawn === false || right.drawn === false) continue;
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
