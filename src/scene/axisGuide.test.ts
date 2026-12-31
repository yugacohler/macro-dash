import { describe, expect, it } from "vitest";
import { SURFACE_LAYOUT, timeToX, yieldToY } from "../data/surface";
import {
  AXIS_TITLES,
  dateAxisRule,
  dateAxisTitle,
  maturityAxisRule,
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

function apart(
  left: { x: number; y: number; z: number },
  right: { x: number; y: number; z: number },
) {
  return Math.hypot(left.x - right.x, left.y - right.y, left.z - right.z);
}

describe("axis titles", () => {
  it("seats each title on its own axis", () => {
    const count = 48;
    const date = dateAxisTitle(count);
    const dateRule = dateAxisRule(count);
    const maturity = maturityAxisTitle(count);
    const maturityRule = maturityAxisRule(count);
    const anchor = yieldAxisAnchor(10, count);
    const yieldTitle = yieldAxisTitle(10, count, 8);
    const nearLip = SURFACE_LAYOUT.maturitySpan / 2;
    const recent = timeToX(count - 1, count);

    expect(date.text).toBe(AXIS_TITLES.date);
    expect(maturity.title.text).toBe(AXIS_TITLES.maturity);
    expect(maturity.scale.text).toBe(AXIS_TITLES.maturityScale);
    expect(yieldTitle.title.text).toBe(AXIS_TITLES.yield);
    expect(yieldTitle.unit.text).toBe(AXIS_TITLES.yieldUnit);

    expect(dateRule.z).toBeGreaterThan(nearLip);
    expect(dateRule.x1).toBeGreaterThan(dateRule.x0);
    expect(date.z).toBeGreaterThan(dateRule.z);
    expect(date.x).toBeGreaterThan(dateRule.x0);
    expect(date.x).toBeLessThan(dateRule.x1);
    expect(date.y).toBeLessThan(1);

    expect(maturityRule.x).toBeGreaterThan(recent);
    expect(maturityRule.z1).toBeGreaterThan(nearLip);
    expect(maturity.title.x).toBeGreaterThan(maturityRule.x);
    expect(maturity.scale.x).toBeCloseTo(maturity.title.x, 8);
    expect(maturity.title.z).toBeGreaterThan(nearLip);
    expect(maturity.scale.z).toBeGreaterThan(nearLip);
    expect(Math.abs(maturity.title.y - maturity.scale.y)).toBeLessThan(0.2);
    const alongEdge = Math.abs(maturity.title.z - maturity.scale.z);
    expect(alongEdge).toBeGreaterThan(1.8);
    expect(alongEdge).toBeLessThan(3.2);

    const staffGap = Math.hypot(yieldTitle.title.x - anchor.x, yieldTitle.title.z - anchor.z);
    expect(staffGap).toBeLessThan(1.35);
    expect(yieldTitle.unit.y).toBeGreaterThan(yieldStaffTop(8));
    expect(yieldTitle.title.y).toBeGreaterThan(yieldTitle.unit.y);
    expect(apart(yieldTitle.title, yieldTitle.unit)).toBeGreaterThan(0.4);
    expect(apart(yieldTitle.title, yieldTitle.unit)).toBeLessThan(1.2);

    expect(apart(date, maturity.title)).toBeGreaterThan(4);
    expect(apart(date, yieldTitle.title)).toBeGreaterThan(4);
    expect(apart(maturity.title, yieldTitle.title)).toBeGreaterThan(4);
  });

  it("puts decade years on the date lip and tenor names on the recent edge", () => {
    const dates = ["1990-01-31", "2000-06-30", "2010-01-29", "2020-03-31", "2024-01-31"];
    const years = yearAxisLabels(dates);
    const nearLip = SURFACE_LAYOUT.maturitySpan / 2;
    expect(years.map((label) => label.text)).toEqual(["2000", "2010", "2020"]);
    const dateRule = dateAxisRule(dates.length);
    for (const label of years) {
      expect(label.z).toBeGreaterThan(nearLip);
      expect(label.z).toBeGreaterThan(dateRule.z);
      expect(label.y).toBeLessThan(1);
    }
    const tenors = tenorAxisLabels(1, 360, 40);
    expect(tenors.map((label) => label.text)).toEqual(["3M", "2Y", "10Y", "30Y"]);
    const rule = maturityAxisRule(40);
    const end = timeToX(39, 40);
    for (const label of tenors) {
      expect(label.x).toBeGreaterThan(end);
      expect(label.x).toBeGreaterThan(rule.x);
      expect(label.y).toBeLessThan(1);
    }
    expect(tenors.some((label) => label.text === "1M")).toBe(false);
  });
});
