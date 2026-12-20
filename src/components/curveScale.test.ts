import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { treasuryToYieldCurve } from "../data/officialCurve";
import { buildSyntheticYieldCurve } from "../data/syntheticYieldCurve";
import { loadTreasuryParYieldDataset } from "../data/treasuryParYield";
import {
  OFFICIAL_CURVE_Y_MAX,
  SYNTHETIC_CURVE_Y_MAX,
  curveYieldDomain,
  curveYieldY,
} from "./curveScale";

const snapshotPath = join(
  dirname(fileURLToPath(import.meta.url)),
  "../../public/data/treasury-par-yields-daily.json",
);

describe("flagship curve scale", () => {
  it("keeps one domain for the whole playback", () => {
    expect(curveYieldDomain(false)).toEqual(curveYieldDomain(false));
    expect(curveYieldDomain(true).max).toBe(SYNTHETIC_CURVE_Y_MAX);
    expect(curveYieldDomain(false).max).toBe(OFFICIAL_CURVE_Y_MAX);
    expect(curveYieldDomain(false).ticks).toEqual([0, 2, 4, 6, 8, 10]);
    expect(curveYieldDomain(true).ticks.at(-1)).toBeLessThan(SYNTHETIC_CURVE_Y_MAX);
  });

  it("maps zero to the baseline and the ceiling to the top", () => {
    const plot = { top: 18, height: 200 };
    expect(curveYieldY(0, OFFICIAL_CURVE_Y_MAX, plot)).toBeCloseTo(218, 8);
    expect(curveYieldY(OFFICIAL_CURVE_Y_MAX, OFFICIAL_CURVE_Y_MAX, plot)).toBeCloseTo(18, 8);
    expect(curveYieldY(5, OFFICIAL_CURVE_Y_MAX, plot)).toBeCloseTo(118, 8);
    expect(curveYieldY(12, OFFICIAL_CURVE_Y_MAX, plot)).toBeCloseTo(18, 8);
  });

  it("covers the committed official peak with less than a point of headroom", async () => {
    const official = treasuryToYieldCurve(
      await loadTreasuryParYieldDataset(readFileSync(snapshotPath, "utf8")),
    );
    let peak = { date: "", months: 0, value: 0 };
    for (const snapshot of official.snapshots) {
      for (const observation of snapshot.observations) {
        if (observation.yieldPct > peak.value) {
          peak = {
            date: snapshot.date,
            months: observation.maturityMonths,
            value: observation.yieldPct,
          };
        }
      }
    }
    expect(peak).toMatchObject({ date: "1990-09-24", months: 360 });
    expect(peak.value).toBeCloseTo(9.18, 2);
    expect(peak.value).toBeLessThanOrEqual(OFFICIAL_CURVE_Y_MAX);
    expect(OFFICIAL_CURVE_Y_MAX - peak.value).toBeGreaterThan(0.4);
    expect(OFFICIAL_CURVE_Y_MAX - peak.value).toBeLessThan(1);
  });

  it("keeps the synthetic Volcker anchor on the synthetic ceiling", () => {
    const synthetic = buildSyntheticYieldCurve();
    let peak = 0;
    for (const snapshot of synthetic.snapshots) {
      for (const observation of snapshot.observations) {
        if (observation.yieldPct > peak) peak = observation.yieldPct;
      }
    }
    expect(peak).toBeGreaterThan(OFFICIAL_CURVE_Y_MAX);
    expect(peak).toBeLessThanOrEqual(SYNTHETIC_CURVE_Y_MAX);
    expect(peak).toBeCloseTo(16.3, 2);
  });
});
