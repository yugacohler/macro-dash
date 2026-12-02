import { describe, expect, it } from "vitest";
import { buildSyntheticYieldCurve, indexOfDate } from "./syntheticYieldCurve";
import {
  SURFACE_LAYOUT,
  buildSurfaceMesh,
  maturityToZ,
  regimeRidgeWeights,
  resampleLogMaturities,
  segmentInversion,
  surfaceFromDataset,
  timeToX,
  yieldAlongLogMaturity,
  yieldToColor,
  yieldToY,
} from "./surface";

describe("yield color", () => {
  it("uses the intaglio ramp by default, cotton lows to pine highs", () => {
    const low = yieldToColor(0.5);
    const high = yieldToColor(15);
    expect(low[0]).toBeGreaterThan(0.75);
    expect(high[1]).toBeGreaterThan(high[0]);
    expect(high[1]).toBeGreaterThan(high[2]);
    const sum = (rgb: readonly number[]) => rgb.reduce((total, channel) => total + channel, 0);
    expect(sum(low)).toBeGreaterThan(sum(high));
    for (const channel of [...low, ...high]) {
      expect(channel).toBeGreaterThanOrEqual(0);
      expect(channel).toBeLessThanOrEqual(1);
    }
  });
});

describe("segment inversion", () => {
  it("glows only the front of an inverted curve, in proportion to the 2s10s gap", () => {
    expect(segmentInversion(5, 24, 5, 4)).toBe(1);
    expect(segmentInversion(4, 120, 5, 4)).toBe(0);
    expect(segmentInversion(4.5, 60, 5, 4)).toBeCloseTo(0.5);
    expect(segmentInversion(6, 3, 5, 4)).toBe(1);
    expect(segmentInversion(8, 240, 5, 4)).toBe(0);
    expect(segmentInversion(6, 24, 4, 5)).toBe(0);
    expect(segmentInversion(3.9, 24, 5, 4)).toBe(0);
  });
});

describe("regime ridges", () => {
  it("marks a prominent crest and leaves a mild wiggle unmarked", () => {
    const yields = [1, 1.2, 1.1, 4.2, 1.4, 1.1, 1];
    const present = new Uint8Array(yields.length).fill(1);
    const ridges = regimeRidgeWeights(yields, present, yields.length, 1, 3, 0.75);
    expect(ridges[3]).toBe(1);
    expect(ridges[2]).toBeCloseTo(0.4);
    expect(ridges[4]).toBeCloseTo(0.4);
    expect(ridges[0]).toBe(0);
    expect(ridges[6]).toBe(0);

    const mild = regimeRidgeWeights(
      [2, 2.1, 2.4, 2.1, 2],
      new Uint8Array(5).fill(1),
      5,
      1,
      2,
      0.75,
    );
    expect(Math.max(...mild)).toBe(0);
  });
});

describe("log-maturity resampling", () => {
  it("keeps knots exact and blends yield halfway in log space", () => {
    expect(yieldAlongLogMaturity(24, [3, 24, 120], [1, 2, 4])).toBeCloseTo(2);
    const mid = Math.exp((Math.log(24) + Math.log(120)) / 2);
    expect(yieldAlongLogMaturity(mid, [24, 120], [2, 4])).toBeCloseTo(3);
    const sampled = resampleLogMaturities([3, 12, 120], 4);
    expect(sampled[0]).toBe(3);
    expect(sampled[sampled.length - 1]).toBe(120);
    expect(sampled).toHaveLength(9);
    expect(sampled[4]).toBe(12);
  });

  it("places the geometric center of the maturity axis at z = 0", () => {
    const center = Math.exp((Math.log(3) + Math.log(360)) / 2);
    expect(maturityToZ(center, 3, 360)).toBeCloseTo(0, 8);
    expect(maturityToZ(360, 3, 360)).toBeGreaterThan(maturityToZ(3, 3, 360));
  });
});

describe("surface mesh", () => {
  it("encodes yield as height, time as x, maturity as z, and an upward normal", () => {
    const mesh = buildSurfaceMesh({
      dates: ["2000-01-01", "2020-01-01"],
      maturityMonths: [3, 360],
      yieldPct: [1, 2, 5, 6],
      inversion: [0, 0, 1, 0.25],
    });

    expect(mesh.timeCount).toBe(2);
    expect(mesh.maturityCount).toBe(2);
    expect(mesh.positions).toHaveLength(12);
    expect(mesh.colors).toHaveLength(12);
    expect(mesh.indices).toHaveLength(6);

    expect(mesh.positions[1]).toBeCloseTo(yieldToY(1));
    expect(mesh.positions[4]).toBeCloseTo(yieldToY(2));
    expect(mesh.positions[7]).toBeCloseTo(yieldToY(5));
    expect(mesh.positions[6]).toBeGreaterThan(mesh.positions[0] ?? 0);
    expect(mesh.positions[0]).toBeCloseTo(timeToX(0, 2));
    expect(mesh.positions[6]).toBeCloseTo(timeToX(1, 2));
    expect(mesh.positions[5]).toBeGreaterThan(mesh.positions[2] ?? 0);

    const lowColor = yieldToColor(1);
    const highColor = yieldToColor(5);
    expect(mesh.colors[0]).toBeCloseTo(lowColor[0]);
    expect(mesh.colors[6]).toBeCloseTo(highColor[0]);
    expect(mesh.inversion[2]).toBe(1);
    expect(mesh.colors[6]).toBeCloseTo(mesh.colors[6]!);

    const [i0, i1, i2] = [mesh.indices[0], mesh.indices[1], mesh.indices[2]];
    expect(i0).toBe(0);
    expect(i1).toBe(1);
    expect(i2).toBe(2);
    const edge1 = [
      mesh.positions[i1! * 3]! - mesh.positions[i0! * 3]!,
      mesh.positions[i1! * 3 + 1]! - mesh.positions[i0! * 3 + 1]!,
      mesh.positions[i1! * 3 + 2]! - mesh.positions[i0! * 3 + 2]!,
    ];
    const edge2 = [
      mesh.positions[i2! * 3]! - mesh.positions[i0! * 3]!,
      mesh.positions[i2! * 3 + 1]! - mesh.positions[i0! * 3 + 1]!,
      mesh.positions[i2! * 3 + 2]! - mesh.positions[i0! * 3 + 2]!,
    ];
    const normalY = edge1[2]! * edge2[0]! - edge1[0]! * edge2[2]!;
    expect(normalY).toBeGreaterThan(0);

    for (const index of mesh.indices) {
      expect(index).toBeGreaterThanOrEqual(0);
      expect(index).toBeLessThan(4);
    }
  });

  it("keeps vertex color independent of the inversion filament", () => {
    const calm = buildSurfaceMesh({
      dates: ["2000-01-01"],
      maturityMonths: [24],
      yieldPct: [4],
      inversion: [0],
    });
    const hot = buildSurfaceMesh({
      dates: ["2000-01-01"],
      maturityMonths: [24],
      yieldPct: [4],
      inversion: [1],
    });
    expect(Array.from(hot.colors)).toEqual(Array.from(calm.colors));
    expect(hot.positions[1]).toBeCloseTo(4 * SURFACE_LAYOUT.yieldScale);
    expect(hot.inversion[0]).toBe(1);
    expect(calm.inversion[0]).toBe(0);
  });

  it("paints each study from its own ramp", () => {
    const grid = {
      dates: ["2000-01-01"],
      maturityMonths: [24],
      yieldPct: [8],
      inversion: [0],
    };
    const themes = ["intaglio", "alabaster", "editorial"] as const;
    const painted = themes.map((theme) => {
      const mesh = buildSurfaceMesh(grid, theme);
      const expected = yieldToColor(8, theme);
      expect(mesh.colors[0]).toBeCloseTo(expected[0]);
      expect(mesh.colors[1]).toBeCloseTo(expected[1]);
      expect(mesh.colors[2]).toBeCloseTo(expected[2]);
      return [mesh.colors[0], mesh.colors[1], mesh.colors[2]];
    });
    expect(painted[0]).not.toEqual(painted[1]);
    expect(painted[1]).not.toEqual(painted[2]);
  });

  it("builds the full illustrative terrain with filament on the 2023 inversion", () => {
    const dataset = buildSyntheticYieldCurve();
    const mesh = surfaceFromDataset(dataset);
    expect(mesh.timeCount).toBe(dataset.snapshots.length);
    expect(mesh.positions).toHaveLength(mesh.timeCount * mesh.maturityCount * 3);
    expect(mesh.indices.length).toBe((mesh.timeCount - 1) * (mesh.maturityCount - 1) * 6);

    const timeIndex = indexOfDate(dataset, "2023-07-01");
    const twoYearSlot = mesh.maturityMonths.findIndex((months) => months === 24);
    const thirtyYearSlot = mesh.maturityMonths.findIndex((months) => months === 360);
    expect(twoYearSlot).toBeGreaterThan(0);
    expect(thirtyYearSlot).toBeGreaterThan(twoYearSlot);
    const front = mesh.inversion[timeIndex * mesh.maturityCount + twoYearSlot] ?? 0;
    const longEnd = mesh.inversion[timeIndex * mesh.maturityCount + thirtyYearSlot] ?? 1;
    expect(front).toBeCloseTo(1);
    expect(longEnd).toBe(0);

    const zirp = indexOfDate(dataset, "2012-07-01");
    let peak = 0;
    for (let maturity = 0; maturity < mesh.maturityCount; maturity += 1) {
      peak = Math.max(peak, mesh.inversion[zirp * mesh.maturityCount + maturity] ?? 0);
    }
    expect(peak).toBe(0);
  });
});
