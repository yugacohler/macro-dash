import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { COMPARE_PRESETS, tenorDeltaBp } from "./comparison.ts";
import { observationAt, read2s10s } from "./curveMath.ts";
import { sampleYield } from "./curveGaps.ts";
import { datasetModeFromSearch, searchForDatasetMode } from "./datasetMode.ts";
import {
  OFFICIAL_DEFAULT_DATE,
  OFFICIAL_PRESETS,
  terrainSample,
  treasuryToYieldCurve,
} from "./officialCurve.ts";
import { OFFICIAL_BADGE_LABEL, provenanceBadge } from "./provenanceBadge.ts";
import { surfaceFromDataset } from "./surface.ts";
import { SYNTHETIC_DATA_BADGE, buildSyntheticYieldCurve } from "./syntheticYieldCurve.ts";
import { loadTreasuryParYieldDataset } from "./treasuryParYield.ts";
import { sampleRibbonTrail, spansForVertices } from "../prototypes/temporal-ribbon/geometry.ts";
import { HYPSOMETRIC_PRESETS, sampleCurve } from "../prototypes/topographic-heatmap/field.ts";
import { RIBBON_CHAPTERS } from "../prototypes/temporal-ribbon/playback.ts";
import { CAMERA_PRESETS } from "../scene/camera.ts";

const snapshotPath = join(
  dirname(fileURLToPath(import.meta.url)),
  "../../public/data/treasury-par-yields-daily.json",
);

const treasury = treasuryToYieldCurve(
  await loadTreasuryParYieldDataset(readFileSync(snapshotPath, "utf8")),
);

function yieldOn(date: string, maturityMonths: number): number | null {
  const snapshot = treasury.snapshots.find((item) => item.date === date);
  if (!snapshot) throw new Error(`Missing ${date}`);
  return observationAt(snapshot, maturityMonths)?.yieldPct ?? null;
}

describe("dataset mode", () => {
  it("defaults to official Treasury yields and keeps the synthetic query", () => {
    expect(datasetModeFromSearch("")).toBe("treasury");
    expect(datasetModeFromSearch("?prototype=heatmap")).toBe("treasury");
    expect(datasetModeFromSearch("?data=synthetic")).toBe("synthetic");
    expect(datasetModeFromSearch("?prototype=ribbon&data=synthetic")).toBe("synthetic");
    expect(datasetModeFromSearch("?data=treasury")).toBe("treasury");

    const synthetic = searchForDatasetMode("?prototype=landscape", "synthetic");
    expect(new URLSearchParams(synthetic.slice(1)).get("data")).toBe("synthetic");
    expect(new URLSearchParams(synthetic.slice(1)).get("prototype")).toBe("landscape");
    expect(searchForDatasetMode(synthetic, "treasury")).toBe("?prototype=landscape");
  });
});

describe("provenance badge", () => {
  it("switches with isSynthetic and never shares a label", () => {
    const synthetic = provenanceBadge({ isSynthetic: true });
    const official = provenanceBadge({ isSynthetic: false });
    expect(synthetic.synthetic).toBe(true);
    expect(synthetic.label).toBe(SYNTHETIC_DATA_BADGE);
    expect(synthetic.testId).toBe("synthetic-badge");
    expect(official.synthetic).toBe(false);
    expect(official.label).toBe(OFFICIAL_BADGE_LABEL);
    expect(official.testId).toBe("provenance-badge");
    expect(official.detail).toContain("% per annum");
    expect(official.detail).toContain("17 U.S.C. § 105");
    expect(official.detail).toContain("Quasi-cubic Hermite");
    expect(official.detail).toContain("monotone convex");
    expect(official.label).not.toContain("SYNTHETIC");
    expect(synthetic.label).not.toBe(official.label);
  });
});

describe("official yield curve", () => {
  it("loads the committed snapshot as observed prints with gaps omitted", () => {
    expect(treasury.isSynthetic).toBe(false);
    expect(treasury.units).toBe("percent_per_annum");
    expect(treasury.id).toBe("us-treasury-par-yields-daily-v1");
    expect(treasury.snapshots.length).toBeGreaterThanOrEqual(9234);
    expect(treasury.snapshots[0]?.date).toBe("1990-01-02");
    expect(treasury.snapshots[9233]?.date).toBe("2026-11-30");
    expect((treasury.snapshots.at(-1)?.date ?? "") >= "2026-11-30").toBe(true);
    expect(treasury.provenance).toContain("U.S. Department of the Treasury");

    expect(yieldOn("1990-01-02", 3)).toBe(7.83);
    expect(yieldOn("1990-01-02", 360)).toBe(8);
    expect(yieldOn("1990-01-02", 240)).toBeNull();
    expect(yieldOn("1990-01-02", 1)).toBeNull();
    expect(yieldOn("1993-10-01", 240)).toBe(6.12);
    expect(yieldOn("2001-07-31", 1)).toBe(3.67);
    expect(yieldOn("2002-02-15", 360)).toBe(5.37);
    expect(yieldOn("2002-02-19", 360)).toBeNull();
    expect(yieldOn("2003-06-16", 360)).toBeNull();
    expect(yieldOn("2006-02-08", 360)).toBeNull();
    expect(yieldOn("2006-02-09", 360)).toBe(4.51);
    expect(yieldOn("2018-10-16", 2)).toBe(2.22);
    expect(yieldOn("2022-10-18", 4)).toBeNull();
    expect(yieldOn("2022-10-19", 4)).toBe(4.32);
    expect(yieldOn("2025-02-14", 1.5)).toBeNull();
    expect(yieldOn("2025-02-18", 1.5)).toBe(4.41);
    expect(yieldOn("2008-12-10", 1)).toBe(0);
    expect(yieldOn("2008-12-10", 3)).toBeNull();

    const blank = treasury.snapshots.find((snapshot) => snapshot.date === "2010-10-11");
    expect(blank?.observations).toEqual([]);
    expect(blank && read2s10s(blank)).toBeNull();

    const opening = treasury.snapshots[0];
    expect(
      opening?.observations.every((observation) => observation.sourceType === "observed"),
    ).toBe(true);
    expect(opening?.observations.some((observation) => observation.yieldPct === 0)).toBe(false);
  });

  it("does not bridge an unpublished tenor, and does bridge adjacent published ones", () => {
    const opening = treasury.snapshots[0];
    if (!opening) throw new Error("missing opening curve");
    const betweenBills = Math.exp((Math.log(6) + Math.log(12)) / 2);
    expect(sampleYield(treasury.maturityMonths, opening, betweenBills)).toBeTypeOf("number");
    const acrossTwentyYear = Math.exp((Math.log(120) + Math.log(240)) / 2);
    expect(sampleYield(treasury.maturityMonths, opening, acrossTwentyYear)).toBeNull();
    expect(sampleYield(treasury.maturityMonths, opening, 360)).toBe(8);
    expect(sampleYield(treasury.maturityMonths, opening, 240)).toBeNull();

    const beforeOneAndHalf = treasury.snapshots.find((snapshot) => snapshot.date === "2025-02-14");
    const debut = treasury.snapshots.find((snapshot) => snapshot.date === "2025-02-18");
    if (!beforeOneAndHalf || !debut) throw new Error("missing 1.5-month dates");
    expect(sampleYield(treasury.maturityMonths, beforeOneAndHalf, 1.5)).toBeNull();
    expect(sampleYield(treasury.maturityMonths, debut, 1.5)).toBe(4.41);
  });

  it("keeps synthetic presets and uses 1990–2026 marks on the official series", () => {
    expect(CAMERA_PRESETS.map((preset) => preset.label)).toContain("Volcker Peak");
    expect(HYPSOMETRIC_PRESETS.map((preset) => preset.label)).toContain("Volcker Peak");
    expect(RIBBON_CHAPTERS.map((chapter) => chapter.label)).toContain("Volcker Peak");
    expect(OFFICIAL_PRESETS.map((preset) => preset.label)).not.toContain("Volcker Peak");
    for (const preset of OFFICIAL_PRESETS) {
      expect(treasury.snapshots.some((snapshot) => snapshot.date === preset.date)).toBe(true);
    }
    expect(treasury.snapshots.some((snapshot) => snapshot.date === OFFICIAL_DEFAULT_DATE)).toBe(
      true,
    );
    for (const preset of COMPARE_PRESETS) {
      expect(treasury.snapshots.some((snapshot) => snapshot.date === preset.date)).toBe(true);
    }
    const active = treasury.snapshots.find((snapshot) => snapshot.date === "2023-07-03");
    const covid = treasury.snapshots.find((snapshot) => snapshot.date === "2020-03-09");
    if (!active || !covid) throw new Error("missing comparison dates");
    expect(tenorDeltaBp(active, covid, 120)).toBe(332);
    expect(tenorDeltaBp(active, covid, 24)).toBe(456);
    expect(tenorDeltaBp(active, covid, 1.5)).toBeNull();
    expect(tenorDeltaBp(active, covid, 4)).toBeNull();
  });

  it("samples the terrain by month without averaging, and leaves the 30-year gap open", () => {
    const terrain = terrainSample(treasury);
    expect(terrain.note).toContain("last business day of each month");
    expect(terrain.note).toContain(
      `${terrain.snapshotIndex.length} of ${treasury.snapshots.length}`,
    );
    expect(terrain.dataset.snapshots.length).toBeGreaterThan(400);
    expect(terrain.dataset.snapshots.length).toBeLessThan(treasury.snapshots.length / 10);
    expect(terrain.dataset.snapshots.some((snapshot) => snapshot.date === "1990-01-31")).toBe(true);
    expect(terrain.dataset.snapshots.some((snapshot) => snapshot.date === "2002-02-28")).toBe(true);

    const january = terrain.dataset.snapshots.find((snapshot) => snapshot.date === "1990-01-31");
    expect(observationAt(january!, 360)?.yieldPct).toBe(8.46);
    expect(observationAt(january!, 120)?.yieldPct).toBe(8.43);

    const mesh = surfaceFromDataset(terrain.dataset);
    expect(mesh.timeCount).toBe(terrain.dataset.snapshots.length);
    for (const index of mesh.indices) {
      expect(mesh.present[index]).toBe(1);
      expect(Number.isFinite(mesh.yields[index])).toBe(true);
    }

    const slot = (date: string, months: number) => {
      const time = mesh.dates.indexOf(date);
      const maturity = mesh.maturityMonths.findIndex((value) => Math.abs(value - months) < 1e-6);
      if (time < 0 || maturity < 0) throw new Error(`Missing mesh sample ${date} ${months}`);
      return mesh.yields[time * mesh.maturityCount + maturity];
    };

    expect(slot("1990-01-31", 360)).toBeCloseTo(8.46, 2);
    expect(slot("1990-01-31", 120)).toBeCloseTo(8.43, 2);
    expect(slot("1990-01-31", 240)).toBeNaN();
    expect(slot("2002-02-28", 360)).toBeNaN();
    const resumed = terrain.dataset.snapshots.find((snapshot) => snapshot.date === "2006-02-28");
    const resumedThirty = resumed ? observationAt(resumed, 360)?.yieldPct : undefined;
    expect(resumedThirty).toBeTypeOf("number");
    expect(slot("2006-02-28", 360)).toBeCloseTo(resumedThirty ?? Number.NaN, 2);

    const synthetic = terrainSample(buildSyntheticYieldCurve());
    expect(synthetic.note).toBeNull();
    expect(synthetic.dataset.snapshots).toHaveLength(buildSyntheticYieldCurve().snapshots.length);
  });

  it("reads the 30-year gap and the 1.5-month debut in the plan and the ribbon", () => {
    const gapIndex = treasury.snapshots.findIndex((snapshot) => snapshot.date === "2003-06-16");
    const gap = sampleCurve(treasury, gapIndex, 360);
    expect(gap.provenance).toBe("not-published");
    expect(gap.yieldPct).toBeNaN();
    const tenYear = sampleCurve(treasury, gapIndex, 120);
    expect(tenYear.provenance).toBe("official-print");
    expect(tenYear.yieldPct).toBe(3.18);

    const debutIndex = treasury.snapshots.findIndex((snapshot) => snapshot.date === "2025-02-18");
    const debut = sampleCurve(treasury, debutIndex, 1.5);
    expect(debut.provenance).toBe("official-print");
    expect(debut.yieldPct).toBe(4.41);
    expect(debut.sourceType).toBe("observed");

    const beforeIndex = treasury.snapshots.findIndex((snapshot) => snapshot.date === "2025-02-14");
    expect(sampleCurve(treasury, beforeIndex, 1.5).provenance).toBe("not-published");

    const opening = sampleCurve(treasury, 0, 3);
    expect(opening.date).toBe("1990-01-02");
    expect(opening.yieldPct).toBe(7.83);
    expect(opening.provenance).toBe("official-print");

    const ribbon = sampleRibbonTrail(treasury, gapIndex, 2);
    const hero = ribbon[ribbon.length - 1];
    expect(hero?.date).toBe("2003-06-16");
    expect(hero?.vertices.find((vertex) => vertex.maturityMonths === 360)?.drawn).toBe(false);
    expect(hero?.vertices.find((vertex) => vertex.maturityMonths === 240)?.drawn).toBe(true);
    const spans = spansForVertices(
      hero?.vertices ?? [],
      hero?.twoYearPct ?? 0,
      hero?.tenYearPct ?? 0,
    );
    expect(spans.some((span) => span.maturity0 <= 240 && span.maturity1 >= 360)).toBe(false);

    const debutRibbon = sampleRibbonTrail(treasury, debutIndex, 0);
    const knot = debutRibbon[0]?.vertices.find((vertex) => vertex.maturityMonths === 1.5);
    expect(knot?.inspectable).toBe(true);
    expect(knot?.yieldPct).toBe(4.41);
    expect(knot?.sourceType).toBe("observed");
  });
});
