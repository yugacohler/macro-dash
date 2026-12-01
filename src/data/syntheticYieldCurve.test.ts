import { describe, expect, it } from "vitest";
import {
  isInverted2s10s,
  requireYield,
  spread2s10sPct,
  spread3m10yPct,
  spreadToBasisPoints,
} from "./curveMath";
import {
  STANDARD_MATURITIES_MONTHS,
  SYNTHETIC_ANCHORS,
  buildSyntheticYieldCurve,
  cosineBlend,
  dateFromMonthIndex,
  indexOfDate,
  monthIndex,
} from "./syntheticYieldCurve";

const dataset = buildSyntheticYieldCurve();

function snapshot(date: string) {
  const found = dataset.snapshots[indexOfDate(dataset, date)];
  if (!found) throw new Error(`missing ${date}`);
  return found;
}

describe("synthetic yield dataset", () => {
  it("declares itself synthetic, with units and provenance", () => {
    expect(dataset.isSynthetic).toBe(true);
    expect(dataset.units).toBe("percent_per_annum");
    expect(dataset.provenance.toLowerCase()).toContain("synthetic");
    expect(dataset.provenance.toLowerCase()).toContain("not a treasury");
  });

  it("is deterministic", () => {
    const again = buildSyntheticYieldCurve();
    expect(again.snapshots.length).toBe(dataset.snapshots.length);
    const left = dataset.snapshots[40];
    const right = again.snapshots[40];
    expect(left && right && left.date).toBe(right?.date);
    expect(left?.observations[4]?.yieldPct).toBe(right?.observations[4]?.yieldPct);
  });

  it("covers every month from January 1980 through November 2026", () => {
    expect(dataset.snapshots[0]?.date).toBe("1980-01-01");
    expect(dataset.snapshots[dataset.snapshots.length - 1]?.date).toBe("2026-11-01");
    expect(dataset.snapshots).toHaveLength(monthIndex("2026-11-01") - monthIndex("1980-01-01") + 1);
    for (let index = 1; index < dataset.snapshots.length; index += 1) {
      const previous = dataset.snapshots[index - 1];
      const current = dataset.snapshots[index];
      expect(previous && current && monthIndex(current.date) - monthIndex(previous.date)).toBe(1);
    }
  });

  it("keeps standard maturities in order on every curve", () => {
    expect(dataset.maturityMonths).toEqual([...STANDARD_MATURITIES_MONTHS]);
    for (const curve of dataset.snapshots) {
      expect(curve.observations.map((observation) => observation.maturityMonths)).toEqual([
        ...STANDARD_MATURITIES_MONTHS,
      ]);
      for (const observation of curve.observations) {
        expect(observation.date).toBe(curve.date);
        expect(Number.isFinite(observation.yieldPct)).toBe(true);
        expect(observation.yieldPct).toBeGreaterThanOrEqual(0);
        expect(observation.yieldPct).toBeLessThan(20);
        expect(["observed", "interpolated"]).toContain(observation.sourceType);
      }
    }
  });

  it("preserves anchor yields exactly and flags only those months observed", () => {
    const anchorDates = new Set(SYNTHETIC_ANCHORS.map((anchor) => anchor.date));
    for (const anchor of SYNTHETIC_ANCHORS) {
      const curve = snapshot(anchor.date);
      expect(curve.observations.every((observation) => observation.sourceType === "observed")).toBe(
        true,
      );
      anchor.yields.forEach((yieldPct, tenor) => {
        expect(curve.observations[tenor]?.yieldPct).toBe(yieldPct);
      });
    }
    expect(
      snapshot("1980-02-01").observations.every(
        (observation) => observation.sourceType === "interpolated",
      ),
    ).toBe(true);
    for (const curve of dataset.snapshots) {
      const expected = anchorDates.has(curve.date) ? "observed" : "interpolated";
      expect(curve.observations[0]?.sourceType).toBe(expected);
    }
  });

  it("cosine-interpolates a non-midpoint month", () => {
    const left = snapshot("1980-03-01");
    const right = snapshot("1981-06-01");
    const between = snapshot("1980-06-01");
    const span = monthIndex("1981-06-01") - monthIndex("1980-03-01");
    const t = cosineBlend((monthIndex("1980-06-01") - monthIndex("1980-03-01")) / span);
    expect(t).not.toBeCloseTo(0.5, 5);
    const expected =
      left.observations[0]!.yieldPct +
      (right.observations[0]!.yieldPct - left.observations[0]!.yieldPct) * t;
    expect(between.observations[0]?.yieldPct).toBeCloseTo(expected, 10);
  });

  it("assigns every month an illustrative regime", () => {
    const ids = new Set(dataset.regimes.map((regime) => regime.id));
    for (const curve of dataset.snapshots) {
      expect(ids.has(curve.regimeId)).toBe(true);
    }
    expect(snapshot("1981-06-01").regimeId).toBe("volcker");
    expect(snapshot("1993-10-01").regimeId).toBe("expansion-90s");
    expect(snapshot("2000-08-01").regimeId).toBe("dotcom");
    expect(snapshot("2007-06-01").regimeId).toBe("pre-gfc");
    expect(snapshot("2012-07-01").regimeId).toBe("zirp");
    expect(snapshot("2019-08-01").regimeId).toBe("inversion-2019");
    expect(snapshot("2020-03-01").regimeId).toBe("covid");
    expect(snapshot("2023-07-01").regimeId).toBe("tightening");
    expect(snapshot("2026-11-01").regimeId).toBe("normalization");
  });

  it("round-trips month indexes", () => {
    expect(dateFromMonthIndex(monthIndex("2024-04-01"))).toBe("2024-04-01");
  });
});

describe("spread and inversion math", () => {
  it("defines 2s10s and 3m10y as the longer tenor minus the shorter", () => {
    const curve = snapshot("2023-07-01");
    const twoYear = requireYield(curve, 24);
    const tenYear = requireYield(curve, 120);
    const threeMonth = requireYield(curve, 3);
    expect(spread2s10sPct(curve)).toBeCloseTo(tenYear - twoYear, 10);
    expect(spread3m10yPct(curve)).toBeCloseTo(tenYear - threeMonth, 10);
    expect(spreadToBasisPoints(spread2s10sPct(curve))).toBe(Math.round((tenYear - twoYear) * 100));
  });

  it("flags inversion only when the 2-year is strictly above the 10-year", () => {
    for (const curve of dataset.snapshots) {
      const inverted = requireYield(curve, 24) > requireYield(curve, 120);
      expect(isInverted2s10s(curve)).toBe(inverted);
      expect(spread2s10sPct(curve) < 0).toBe(inverted);
    }
  });

  it("recalls the regime geometries the scenario is built to show", () => {
    const volcker = snapshot("1981-06-01");
    expect(requireYield(volcker, 3)).toBeGreaterThan(14);
    expect(isInverted2s10s(volcker)).toBe(true);

    const expansion = snapshot("1993-10-01");
    expect(isInverted2s10s(expansion)).toBe(false);
    expect(spread2s10sPct(expansion)).toBeGreaterThan(1);

    const dotcom = snapshot("2000-08-01");
    expect(isInverted2s10s(dotcom)).toBe(true);
    expect(spread3m10yPct(dotcom)).toBeLessThan(0);

    const preGfc = snapshot("2006-12-01");
    expect(isInverted2s10s(preGfc)).toBe(true);
    expect(spread3m10yPct(preGfc)).toBeLessThan(0);
    expect(isInverted2s10s(snapshot("2007-06-01"))).toBe(true);

    const zirp = snapshot("2012-07-01");
    expect(requireYield(zirp, 3)).toBeLessThan(0.2);
    expect(requireYield(zirp, 120)).toBeGreaterThan(1);
    expect(isInverted2s10s(zirp)).toBe(false);

    const inversion2019 = snapshot("2019-08-01");
    expect(isInverted2s10s(inversion2019)).toBe(true);
    expect(spread2s10sPct(inversion2019)).toBeGreaterThan(-0.2);

    const covid = snapshot("2020-03-01");
    expect(requireYield(covid, 120)).toBeLessThan(1);
    expect(isInverted2s10s(covid)).toBe(false);

    const tightening = snapshot("2023-07-01");
    expect(spread2s10sPct(tightening)).toBeLessThan(-0.8);
    expect(spread3m10yPct(tightening)).toBeLessThan(-1);
    expect(isInverted2s10s(snapshot("2022-10-01"))).toBe(true);
    expect(isInverted2s10s(snapshot("2024-04-01"))).toBe(true);
    expect(isInverted2s10s(snapshot("2024-09-01"))).toBe(false);

    const normalization = snapshot("2026-11-01");
    expect(isInverted2s10s(normalization)).toBe(false);
    expect(spread2s10sPct(normalization)).toBeGreaterThan(0.4);
  });
});
