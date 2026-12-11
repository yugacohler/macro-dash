import { describe, expect, it } from "vitest";
import { buildSyntheticYieldCurve, indexOfDate } from "../data/syntheticYieldCurve";
import { timeToX } from "../data/surface";
import { PRESET_DATES, cameraPose, dampToward, flagshipCameraPose, CAMERA_BLEND } from "./camera";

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

  it("eases a preset toward its pose without jumping the whole way", () => {
    expect(CAMERA_BLEND).toBeGreaterThan(0);
    expect(CAMERA_BLEND).toBeLessThan(1);
    expect(dampToward(0, 10, CAMERA_BLEND)).toBeCloseTo(0.85, 6);
    expect(dampToward(0, 10, 1)).toBe(10);
    let value = 0;
    for (let step = 0; step < 90; step += 1) value = dampToward(value, 10, CAMERA_BLEND);
    expect(value).toBeGreaterThan(9.9);
    expect(value).toBeLessThanOrEqual(10);
  });

  it("frames isometric, front, and topographic poses, and reset returns home", () => {
    const home = flagshipCameraPose("isometric", dataset, 0);
    const reset = flagshipCameraPose("reset", dataset, indexOfDate(dataset, "2020-03-01"));
    expect(reset).toEqual(home);
    const [hx, hy, hz] = home.position;
    const [tx, ty, tz] = home.target;
    expect(Math.abs(hx - tx)).toBeGreaterThan(8);
    expect(hz - tz).toBeGreaterThan(8);
    expect(hy - ty).toBeGreaterThan(6);

    const plan = flagshipCameraPose("topographic", dataset, 0);
    const rise = plan.position[1] - plan.target[1];
    expect(rise).toBeGreaterThan(20);
    expect(rise).toBeGreaterThan(Math.abs(plan.position[0] - plan.target[0]) * 8);
    expect(rise).toBeGreaterThan(Math.abs(plan.position[2] - plan.target[2]) * 8);

    const early = flagshipCameraPose("front", dataset, indexOfDate(dataset, "2008-11-01"));
    const later = flagshipCameraPose("front", dataset, indexOfDate(dataset, "2020-03-01"));
    expect(early.target[0]).not.toBeCloseTo(later.target[0], 2);
    expect(later.position[0]).toBeGreaterThan(later.target[0]);
    expect(later.position[0] - later.target[0]).toBeGreaterThan(14);
    expect(Math.abs(later.position[2] - later.target[2])).toBeLessThan(1);
    expect(later.position[1]).toBeGreaterThan(later.target[1]);
  });

  it("looks along the time axis for a cross-sectional slice", () => {
    const index = indexOfDate(dataset, "2020-03-01");
    const pose = cameraPose("slice", dataset, index);
    const x = timeToX(index, count);
    expect(pose.target[0]).toBeCloseTo(x, 6);
    expect(pose.position[0]).toBeGreaterThan(pose.target[0]);
  });
});
