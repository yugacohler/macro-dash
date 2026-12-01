import { describe, expect, it } from "vitest";
import { spread2s10sPct } from "../../data/curveMath";
import { yieldAlongLogMaturity } from "../../data/surface";
import { buildSyntheticYieldCurve, indexOfDate } from "../../data/syntheticYieldCurve";
import {
  YIELD_COLOR_DOMAIN,
  hypsometricLut,
  lutStop,
  srgbToOklab,
  yieldLightness,
  yieldToHypsometricRgb,
} from "./colors";
import {
  HYPSOMETRIC_PRESETS,
  bandContaining,
  bilinearYield,
  buildPlanField,
  clampTimeWindow,
  compareDates,
  contourLevels,
  fractionToMaturity,
  fullTimeWindow,
  hitFromPlotFractions,
  inversionBands,
  isMajorContour,
  logSpacedMaturities,
  majorContourLabels,
  marchContours,
  maturityToFraction,
  panTimeWindow,
  presetById,
  sampleCurve,
  sharedYieldCeiling,
  snapMaturityMonths,
  timeAxisTicks,
  windowForRegime,
  type PlanField,
} from "./field";

const dataset = buildSyntheticYieldCurve();

function snapshot(date: string) {
  const found = dataset.snapshots[indexOfDate(dataset, date)];
  if (!found) throw new Error(`missing ${date}`);
  return found;
}

function matrixField(rows: number[][]): PlanField {
  const maturityCount = rows.length;
  const timeCount = rows[0]?.length ?? 0;
  const yields = new Float32Array(timeCount * maturityCount);
  rows.forEach((row, maturityIndex) => {
    row.forEach((value, timeIndex) => {
      yields[timeIndex * maturityCount + maturityIndex] = value;
    });
  });
  return {
    dates: Array.from({ length: timeCount }, (_, index) => `2000-0${index + 1}-01`),
    maturityMonths: Array.from({ length: maturityCount }, (_, index) => index + 1),
    yields,
    spreads: new Float32Array(timeCount),
    inverted: new Uint8Array(timeCount),
    hatch: [],
    timeCount,
    maturityCount,
  };
}

describe("hypsometric color", () => {
  it("keeps a fixed 0–16% domain and a rising lightness", () => {
    expect(YIELD_COLOR_DOMAIN).toEqual({ min: 0, max: 16 });
    let previous = -1;
    const distances: number[] = [];
    let lastLab: [number, number, number] | null = null;
    for (let yieldPct = 0; yieldPct <= 16; yieldPct += 0.5) {
      const [red, green, blue] = yieldToHypsometricRgb(yieldPct);
      for (const channel of [red, green, blue]) {
        expect(channel).toBeGreaterThanOrEqual(0);
        expect(channel).toBeLessThanOrEqual(1);
      }
      const lab = srgbToOklab(red, green, blue);
      const lightness = yieldLightness(yieldPct);
      expect(lightness).toBeGreaterThan(previous);
      previous = lightness;
      if (lastLab) {
        distances.push(Math.hypot(lab[0] - lastLab[0], lab[1] - lastLab[1], lab[2] - lastLab[2]));
      }
      lastLab = lab;
    }
    const min = Math.min(...distances);
    const max = Math.max(...distances);
    expect(min).toBeGreaterThan(0);
    expect(max / min).toBeLessThan(1.8);
    expect(yieldToHypsometricRgb(4)).toEqual(yieldToHypsometricRgb(4));
    expect(yieldToHypsometricRgb(-2)).toEqual(yieldToHypsometricRgb(0));
    expect(yieldToHypsometricRgb(20)).toEqual(yieldToHypsometricRgb(16));
  });

  it("builds a byte LUT on the same domain", () => {
    const lut = hypsometricLut(17);
    expect(lut).toHaveLength(17 * 3);
    const low = yieldToHypsometricRgb(0);
    const high = yieldToHypsometricRgb(16);
    expect(lut[0]).toBe(Math.round(low[0] * 255));
    expect(lut[lut.length - 3]).toBe(Math.round(high[0] * 255));
    expect(lutStop(0, 17)).toBe(0);
    expect(lutStop(16, 17)).toBe(16);
    expect(lutStop(8, 17)).toBe(8);
  });
});

describe("yield grid", () => {
  const field = buildPlanField(dataset, 37);

  it("matches log-maturity interpolation and does not rewrite yields on inverted dates", () => {
    expect(field.maturityMonths[0]).toBe(3);
    expect(field.maturityMonths[field.maturityCount - 1]).toBe(360);
    expect(field.timeCount).toBe(dataset.snapshots.length);
    const dates = ["1981-06-01", "2000-08-01", "2012-07-01", "2023-07-01"];
    for (const date of dates) {
      const timeIndex = indexOfDate(dataset, date);
      const curve = snapshot(date);
      const knots = dataset.maturityMonths;
      const knotYields = curve.observations.map((observation) => observation.yieldPct);
      for (let maturity = 0; maturity < field.maturityCount; maturity += 4) {
        const months = field.maturityMonths[maturity];
        expect(months).toBeDefined();
        const expected = yieldAlongLogMaturity(months ?? 0, knots, knotYields);
        expect(field.yields[timeIndex * field.maturityCount + maturity]).toBeCloseTo(expected, 5);
      }
      expect(field.spreads[timeIndex]).toBeCloseTo(spread2s10sPct(curve), 6);
    }
  });

  it("hatches only the inverted segment, never the long bond", () => {
    const inverted = indexOfDate(dataset, "2023-07-01");
    const calm = indexOfDate(dataset, "2012-07-01");
    const hot = field.hatch.find((column) => column.dateIndex === inverted);
    expect(hot).toBeDefined();
    expect(field.hatch.some((column) => column.dateIndex === calm)).toBe(false);
    const twoYear = field.maturityMonths.findIndex((months) => Math.abs(months - 24) < 2);
    const longBond = field.maturityCount - 1;
    const covers = (index: number) =>
      hot?.spans.some((span) => span.m0 <= index && index <= span.m1) ?? false;
    expect(covers(twoYear)).toBe(true);
    expect(covers(longBond)).toBe(false);
    expect(field.inverted[inverted]).toBe(1);
    expect(field.inverted[calm]).toBe(0);
  });
});

describe("marching-squares contours", () => {
  it("draws a vertical iso-line where a time ramp crosses the level", () => {
    const field = matrixField([
      [0, 1, 2, 3],
      [0, 1, 2, 3],
      [0, 1, 2, 3],
    ]);
    const lines = marchContours(field.yields, field.timeCount, field.maturityCount, [1.5]);
    expect(lines).toHaveLength(1);
    const line = lines[0];
    expect(line?.closed).toBe(false);
    for (const point of line?.points ?? []) {
      expect(point.t).toBeCloseTo(1.5, 5);
      expect(bilinearYield(field, point.t, point.m)).toBeCloseTo(1.5, 5);
    }
    const ms = (line?.points ?? []).map((point) => point.m);
    expect(Math.min(...ms)).toBeCloseTo(0, 5);
    expect(Math.max(...ms)).toBeCloseTo(2, 5);
  });

  it("resolves a saddle without joining across the low center", () => {
    const field = matrixField([
      [2, 0],
      [0, 2],
    ]);
    const lines = marchContours(field.yields, 2, 2, [1]);
    expect(lines).toHaveLength(2);
    const endpoints = lines.map((line) =>
      line.points.map((point) => [Number(point.t.toFixed(4)), Number(point.m.toFixed(4))]),
    );
    const has = (t: number, m: number) =>
      endpoints.some((line) => line.some(([pt, pm]) => pt === t && pm === m));
    expect(has(0, 0.5)).toBe(true);
    expect(has(0.5, 0)).toBe(true);
    expect(has(1, 0.5)).toBe(true);
    expect(has(0.5, 1)).toBe(true);
    for (const line of lines) {
      for (const point of line.points) {
        expect(bilinearYield(field, point.t, point.m)).toBeCloseTo(1, 5);
      }
    }
  });

  it("isolates a single corner that sits above the level", () => {
    const field = matrixField([
      [2, 2],
      [2, 0],
    ]);
    const lines = marchContours(field.yields, 2, 2, [1]);
    expect(lines).toHaveLength(1);
    const points = lines[0]?.points ?? [];
    expect(points).toHaveLength(2);
    const keys = points.map((point) => `${point.t.toFixed(2)},${point.m.toFixed(2)}`).sort();
    expect(keys).toEqual(["0.50,1.00", "1.00,0.50"]);
  });

  it("emits no contour when the field does not cross the level", () => {
    const field = matrixField([
      [1, 1],
      [1, 1],
    ]);
    expect(marchContours(field.yields, 2, 2, [4])).toHaveLength(0);
    expect(contourLevels()).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
    expect(isMajorContour(4)).toBe(true);
    expect(isMajorContour(5)).toBe(false);
  });

  it("labels major contours on the illustrative field", () => {
    const field = buildPlanField(dataset, 25);
    const lines = marchContours(field.yields, field.timeCount, field.maturityCount, [2, 4, 10]);
    for (const line of lines) {
      for (const point of line.points) {
        expect(bilinearYield(field, point.t, point.m)).toBeCloseTo(line.level, 4);
      }
    }
    const window = fullTimeWindow(field.timeCount);
    const labels = majorContourLabels(lines, window, field.maturityCount);
    expect(labels.map((label) => label.level)).toEqual([2, 4, 10]);
    for (const label of labels) {
      expect(label.point.t).toBeGreaterThanOrEqual(window.start);
      expect(label.point.t).toBeLessThanOrEqual(window.end);
    }
  });
});

describe("crosshair lookup", () => {
  const field = buildPlanField(dataset, 41);

  it("reads an anchor tenor exactly, including provenance and 2s10s", () => {
    const dateIndex = indexOfDate(dataset, "2023-07-01");
    const x = dateIndex / (field.timeCount - 1);
    const minMonths = 3;
    const maxMonths = 360;
    const yFromTop = 1 - maturityToFraction(24, minMonths, maxMonths);
    const hit = hitFromPlotFractions(
      field,
      fullTimeWindow(field.timeCount),
      x,
      yFromTop,
      dataset.maturityMonths,
    );
    expect(hit.dateIndex).toBe(dateIndex);
    expect(hit.maturityMonths).toBe(24);
    const sample = sampleCurve(dataset, hit.dateIndex, hit.maturityMonths);
    expect(sample.date).toBe("2023-07-01");
    expect(sample.yieldPct).toBeCloseTo(4.85, 6);
    expect(sample.provenance).toBe("model-anchor");
    expect(sample.spread2s10sPct).toBeCloseTo(3.9 - 4.85, 6);
    expect(sample.spreadBp).toBe(-95);
    expect(sample.inverted).toBe(true);
  });

  it("interpolates between tenors and flags an interpolated month", () => {
    const mid = Math.exp((Math.log(24) + Math.log(36)) / 2);
    const anchor = sampleCurve(dataset, indexOfDate(dataset, "2023-07-01"), mid);
    expect(anchor.maturityMonths).toBeCloseTo(mid, 6);
    expect(anchor.yieldPct).toBeCloseTo(4.675, 6);
    expect(anchor.provenance).toBe("interpolated-tenor");

    const month = sampleCurve(dataset, indexOfDate(dataset, "1980-02-01"), 3);
    expect(month.yieldPct).toBeCloseTo(13.8, 6);
    expect(month.provenance).toBe("interpolated-month");
    expect(month.sourceType).toBe("interpolated");

    const both = sampleCurve(dataset, indexOfDate(dataset, "1980-02-01"), mid);
    expect(both.provenance).toBe("interpolated-month-and-tenor");
  });

  it("snaps only when the pointer is close to a standard tenor", () => {
    expect(snapMaturityMonths(24.2, dataset.maturityMonths, 3, 360)).toBe(24);
    const mid = Math.exp((Math.log(24) + Math.log(36)) / 2);
    expect(snapMaturityMonths(mid, dataset.maturityMonths, 3, 360)).toBeCloseTo(mid, 6);
    const edges = fullTimeWindow(dataset.snapshots.length);
    expect(hitFromPlotFractions(field, edges, 0, 1, dataset.maturityMonths).maturityMonths).toBe(3);
    expect(hitFromPlotFractions(field, edges, 1, 0, dataset.maturityMonths).maturityMonths).toBe(
      360,
    );
    expect(hitFromPlotFractions(field, edges, 0, 0.5, dataset.maturityMonths).dateIndex).toBe(0);
    expect(hitFromPlotFractions(field, edges, 1, 0.5, dataset.maturityMonths).dateIndex).toBe(
      dataset.snapshots.length - 1,
    );
  });

  it("round-trips log maturity", () => {
    const samples = logSpacedMaturities(3, 360, 5);
    expect(samples[0]).toBe(3);
    expect(samples[4]).toBe(360);
    expect(maturityToFraction(samples[2] ?? 0, 3, 360)).toBeCloseTo(0.5, 6);
    expect(fractionToMaturity(0.5, 3, 360)).toBeCloseTo(samples[2] ?? 0, 6);
  });
});

describe("date comparison", () => {
  it("subtracts the comparison curve tenor by tenor and in the 2s10s", () => {
    const primary = indexOfDate(dataset, "2023-07-01");
    const comparison = indexOfDate(dataset, "2020-08-01");
    const result = compareDates(dataset, primary, comparison);
    expect(result.primaryDate).toBe("2023-07-01");
    expect(result.comparisonDate).toBe("2020-08-01");
    const twoYear = result.tenors.find((tenor) => tenor.maturityMonths === 24);
    const tenYear = result.tenors.find((tenor) => tenor.maturityMonths === 120);
    expect(twoYear?.primaryPct).toBeCloseTo(4.85, 6);
    expect(twoYear?.comparisonPct).toBeCloseTo(0.14, 6);
    expect(twoYear?.deltaPct).toBeCloseTo(4.71, 6);
    expect(twoYear?.deltaBp).toBe(471);
    expect(tenYear?.deltaPct).toBeCloseTo(3.9 - 0.64, 6);
    expect(result.primarySpreadPct).toBeCloseTo(-0.95, 6);
    expect(result.comparisonSpreadPct).toBeCloseTo(0.5, 6);
    expect(result.spreadDeltaPct).toBeCloseTo(-1.45, 6);
    expect(result.spreadDeltaBp).toBe(-145);
  });

  it("is zero when the two dates are the same", () => {
    const index = indexOfDate(dataset, "2008-11-01");
    const result = compareDates(dataset, index, index);
    for (const tenor of result.tenors) {
      expect(tenor.deltaPct).toBe(0);
      expect(tenor.deltaBp).toBe(0);
    }
    expect(result.spreadDeltaPct).toBe(0);
    expect(result.spreadDeltaBp).toBe(0);
  });

  it("shares one yield ceiling that still shows a low comparison", () => {
    expect(sharedYieldCeiling([4.85, 1.35])).toBe(6);
    expect(sharedYieldCeiling([16.3, 0.1])).toBe(18);
    expect(sharedYieldCeiling([3.2])).toBe(4);
  });
});

describe("inversion bands", () => {
  const bands = inversionBands(dataset);

  it("partitions every strictly inverted month and leaves the rest out", () => {
    expect(bands.length).toBeGreaterThan(0);
    const covered = new Set<number>();
    for (const item of bands) {
      expect(item.monthCount).toBe(item.endIndex - item.startIndex + 1);
      expect(item.startDate).toBe(dataset.snapshots[item.startIndex]?.date);
      expect(item.endDate).toBe(dataset.snapshots[item.endIndex]?.date);
      for (let index = item.startIndex; index <= item.endIndex; index += 1) {
        expect(covered.has(index)).toBe(false);
        covered.add(index);
        const curve = dataset.snapshots[index];
        expect(curve && spread2s10sPct(curve)).toBeLessThan(0);
      }
    }
    dataset.snapshots.forEach((curve, index) => {
      const inverted = spread2s10sPct(curve) < 0;
      expect(covered.has(index)).toBe(inverted);
    });
    for (let index = 1; index < bands.length; index += 1) {
      const previous = bands[index - 1];
      const current = bands[index];
      if (!previous || !current) throw new Error("missing inversion band");
      expect(current.startIndex).toBeGreaterThan(previous.endIndex + 1);
    }
  });

  it("contains the 2000 and 2023 inversions and not the 2012 low", () => {
    const dotcom = indexOfDate(dataset, "2000-08-01");
    const inversion = indexOfDate(dataset, "2023-07-01");
    const zirp = indexOfDate(dataset, "2012-07-01");
    expect(bandContaining(bands, dotcom)?.startDate).toBeDefined();
    expect(bandContaining(bands, inversion)?.startDate).toBeDefined();
    expect(bandContaining(bands, zirp)).toBeNull();
  });
});

describe("time window", () => {
  const length = dataset.snapshots.length;

  it("clamps, pans, and frames regime presets", () => {
    expect(clampTimeWindow(-10, 4, length)).toEqual({ start: 0, end: 4 });
    expect(clampTimeWindow(length + 5, length + 8, length).end).toBe(length - 1);
    const shrunk = clampTimeWindow(10, 10, length);
    expect(shrunk.end - shrunk.start).toBeGreaterThanOrEqual(1);

    const window = { start: 20, end: 40 };
    expect(panTimeWindow(window, 5, length)).toEqual({ start: 5, end: 25 });
    expect(panTimeWindow(window, -10, length)).toEqual({ start: 0, end: 20 });
    expect(panTimeWindow(window, length, length).end).toBe(length - 1);

    for (const preset of HYPSOMETRIC_PRESETS) {
      const framed = windowForRegime(dataset, preset.regimeId);
      const dateIndex = indexOfDate(dataset, preset.date);
      expect(dateIndex).toBeGreaterThanOrEqual(framed.start);
      expect(dateIndex).toBeLessThanOrEqual(framed.end);
      expect(presetById(preset.id).date).toBe(preset.date);
    }
  });

  it("labels years on the full record and months inside a short window", () => {
    const full = timeAxisTicks(
      dataset.snapshots.map((curve) => curve.date),
      fullTimeWindow(length),
    );
    expect(full.some((tick) => tick.label === "1980")).toBe(true);
    expect(full.some((tick) => tick.label === "2025")).toBe(true);
    expect(full.every((tick) => tick.label.length === 4)).toBe(true);

    const start = indexOfDate(dataset, "2000-01-01");
    const end = indexOfDate(dataset, "2000-12-01");
    const months = timeAxisTicks(
      dataset.snapshots.map((curve) => curve.date),
      { start, end },
    );
    expect(months.map((tick) => tick.label)).toContain("Jan");
    expect(months.map((tick) => tick.label)).toContain("Jul");
  });
});
