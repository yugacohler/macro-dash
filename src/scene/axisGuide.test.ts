import { describe, expect, it } from "vitest";
import { SURFACE_LAYOUT, timeToX, yieldToY } from "../data/surface";
import {
  AXIS_TITLES,
  dateAxisTitle,
  maturityAxisTitle,
  tenorAxisLabels,
  yearAxisLabels,
  yieldAxisAnchor,
  yieldAxisTicks,
  yieldAxisTitle,
  yieldStaffTop,
  yieldTickLayout,
} from "./axisGuide";

describe("yield axis ticks", () => {
  it("labels even percents from zero through a ceiling above the data", () => {
    expect(yieldAxisTicks(9.1)).toEqual([0, 4, 8, 12]);
    expect(yieldAxisTicks(16)).toEqual([0, 4, 8, 12, 16]);
    expect(yieldAxisTicks(0)).toEqual([0, 4]);
    expect(yieldAxisTicks(Number.NaN)).toEqual([0, 4]);
    expect(yieldAxisTicks(-3)).toEqual([0, 4]);
  });

  it("places tick heights on the same scale as the terrain", () => {
    const ticks = yieldTickLayout(12, 40, 9);
    expect(ticks.map((tick) => tick.text)).toEqual(["0", "4", "8", "12"]);
    expect(ticks[0]?.y).toBeGreaterThan(0);
    for (const tick of ticks.slice(1)) {
      expect(tick.y).toBeCloseTo(yieldToY(Number(tick.text)), 8);
    }
    expect(yieldStaffTop(9)).toBeCloseTo(yieldToY(12), 8);
  });

  it("keeps the yield staff outside the mesh, on the active column", () => {
    const anchor = yieldAxisAnchor(12, 40);
    expect(anchor.x).toBeCloseTo(timeToX(12, 40), 8);
    expect(anchor.z).toBeLessThan(-SURFACE_LAYOUT.maturitySpan / 2);
    const ticks = yieldTickLayout(12, 40, 8);
    for (const tick of ticks) {
      expect(tick.z).toBeLessThan(anchor.z);
      expect(tick.x).toBeCloseTo(anchor.x, 8);
    }
  });
});

describe("axis titles", () => {
  it("names date, log maturity, and yield in percent", () => {
    const count = 48;
    const date = dateAxisTitle(count);
    const maturity = maturityAxisTitle(count);
    const yieldTitle = yieldAxisTitle(10, count, 8);
    expect(date.text).toBe(AXIS_TITLES.date);
    expect(maturity.title.text).toBe(AXIS_TITLES.maturity);
    expect(maturity.scale.text).toBe(AXIS_TITLES.maturityScale);
    expect(yieldTitle.title.text).toBe(AXIS_TITLES.yield);
    expect(yieldTitle.unit.text).toBe(AXIS_TITLES.yieldUnit);
    expect(date.x).toBeGreaterThan(0);
    expect(date.z).toBeLessThan(-SURFACE_LAYOUT.maturitySpan / 2);
    expect(Math.abs(maturity.title.x)).toBeLessThan(SURFACE_LAYOUT.timeSpan / 2);
    expect(maturity.title.z).toBeLessThan(-SURFACE_LAYOUT.maturitySpan / 2);
    expect(maturity.title.y).toBeGreaterThan(maturity.scale.y);
    expect(yieldTitle.title.x).toBeLessThan(yieldAxisAnchor(10, count).x);
    expect(yieldTitle.title.y).toBeGreaterThan(yieldTitle.unit.y);
  });

  it("puts decade years and tenor names where the default frame can see them", () => {
    const dates = ["1990-01-31", "2000-06-30", "2010-01-29", "2020-03-31", "2024-01-31"];
    const years = yearAxisLabels(dates);
    expect(years.map((label) => label.text)).toEqual(["2000", "2010", "2020"]);
    for (const label of years) {
      expect(label.z).toBeLessThan(-SURFACE_LAYOUT.maturitySpan / 2);
    }
    const tenors = tenorAxisLabels(1, 360, 40);
    expect(tenors.map((label) => label.text)).toEqual(["3M", "2Y", "10Y", "30Y"]);
    const end = timeToX(39, 40);
    for (const label of tenors) expect(label.x).toBeLessThan(end);
    expect(tenors.some((label) => label.text === "1M")).toBe(false);
  });
});
