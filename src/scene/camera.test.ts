import { describe, expect, it } from "vitest";
import { buildSyntheticYieldCurve, indexOfDate } from "../data/syntheticYieldCurve";
import { timeToX } from "../data/surface";
import { PRESET_DATES, cameraPose } from "./camera";

describe("camera presets", () => {
  const dataset = buildSyntheticYieldCurve();
  const count = dataset.snapshots.length;

  it("parks the Volcker and 2022–24 cameras on those dates", () => {
    const volcker = cameraPose("volcker", dataset, 0);
    const inversion = cameraPose("inversion-2022", dataset, 0);
    expect(volcker.target[0]).toBeCloseTo(
      timeToX(indexOfDate(dataset, PRESET_DATES.volcker), count),
      6,
    );
    expect(inversion.target[0]).toBeCloseTo(
      timeToX(indexOfDate(dataset, PRESET_DATES.inversion), count),
      6,
    );
  });

  it("looks along the time axis for a cross-sectional slice", () => {
    const index = indexOfDate(dataset, "2020-03-01");
    const pose = cameraPose("slice", dataset, index);
    const x = timeToX(index, count);
    expect(pose.target[0]).toBeCloseTo(x, 6);
    expect(pose.position[0]).toBeGreaterThan(pose.target[0]);
  });
});
