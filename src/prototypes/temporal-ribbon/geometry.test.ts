import { describe, expect, it } from "vitest";
import { isInverted2s10s, requireYield } from "../../data/curveMath";
import { MATURITY_INTERVALS } from "../../data/surface";
import {
  STANDARD_MATURITIES_MONTHS,
  buildSyntheticYieldCurve,
  indexOfDate,
} from "../../data/syntheticYieldCurve";
import { INVERSION_CORE, INVERSION_SHADOW, yieldRibbonColor, yieldRibbonRgb } from "./colors";
import {
  RIBBON_Y_MAX,
  inspectionFromVertex,
  logMaturityT,
  maturityToPlotX,
  plotBoxFor,
  polylinePath,
  sampleRibbonTrail,
  spanUsesInversion,
  spansForVertices,
  trailOpacity,
  yieldToPlotY,
} from "./geometry";

const dataset = buildSyntheticYieldCurve();

function heroAt(date: string, trailMonths = 0) {
  const curves = sampleRibbonTrail(dataset, indexOfDate(dataset, date), trailMonths);
  const hero = curves[curves.length - 1];
  if (!hero) throw new Error(`missing hero ${date}`);
  return { curves, hero };
}

describe("ribbon trail geometry", () => {
  const box = plotBoxFor(1000, 500);

  it("maps maturity logarithmically and yield linearly", () => {
    expect(logMaturityT(3)).toBe(0);
    expect(logMaturityT(360)).toBe(1);
    expect(logMaturityT(1)).toBe(0);
    expect(logMaturityT(1000)).toBe(1);

    const geometric = Math.sqrt(3 * 360);
    const left = maturityToPlotX(3, box);
    const right = maturityToPlotX(360, box);
    expect(left).toBeCloseTo(box.padLeft, 8);
    expect(right).toBeCloseTo(box.width - box.padRight, 8);
    expect(maturityToPlotX(geometric, box)).toBeCloseTo((left + right) / 2, 6);
    expect(maturityToPlotX((3 + 360) / 2, box)).toBeGreaterThan((left + right) / 2 + 40);

    expect(yieldToPlotY(0, box)).toBeCloseTo(box.height - box.padBottom, 8);
    expect(yieldToPlotY(RIBBON_Y_MAX, box)).toBeCloseTo(box.padTop, 8);
    expect(yieldToPlotY(9, box)).toBeCloseTo((yieldToPlotY(0, box) + yieldToPlotY(18, box)) / 2, 6);
    expect(yieldToPlotY(40, box)).toBeCloseTo(box.padTop, 8);
  });

  it("uses a tighter margin on narrow plots", () => {
    expect(plotBoxFor(390, 400).compact).toBe(true);
    expect(plotBoxFor(390, 400).padLeft).toBeLessThan(plotBoxFor(1440, 800).padLeft);
    expect(plotBoxFor(0, 0).width).toBe(1);
  });

  it("samples every month in the trail and keeps knot yields exact", () => {
    const heroIndex = indexOfDate(dataset, "2023-07-01");
    const { curves, hero } = heroAt("2023-07-01", 24);
    expect(curves).toHaveLength(25);
    expect(hero.hero).toBe(true);
    expect(hero.date).toBe("2023-07-01");
    expect(hero.opacity).toBe(1);
    expect(curves[0]?.date).toBe(dataset.snapshots[heroIndex - 24]?.date);
    expect(curves[0]?.ageMonths).toBe(24);

    for (let index = 1; index < curves.length; index += 1) {
      const previous = curves[index - 1];
      const current = curves[index];
      if (!previous || !current) throw new Error("missing trail curve");
      expect(current.index - previous.index).toBe(1);
      expect(current.opacity).toBeGreaterThan(previous.opacity);
    }

    const snapshot = dataset.snapshots[heroIndex];
    const knots = hero.vertices.filter((vertex) => vertex.inspectable);
    expect(knots.map((vertex) => vertex.maturityMonths)).toEqual([...STANDARD_MATURITIES_MONTHS]);
    knots.forEach((vertex, tenor) => {
      expect(vertex.yieldPct).toBe(snapshot?.observations[tenor]?.yieldPct);
      expect(vertex.sourceType).toBe(snapshot?.observations[tenor]?.sourceType);
    });
    expect(hero.vertices.length).toBe(
      (STANDARD_MATURITIES_MONTHS.length - 1) * MATURITY_INTERVALS + 1,
    );
    expect(hero.vertices.some((vertex) => !vertex.inspectable)).toBe(true);
  });

  it("does not invent history before the first month", () => {
    const curves = sampleRibbonTrail(dataset, 2, 24);
    expect(curves.map((curve) => curve.index)).toEqual([0, 1, 2]);
    expect(curves[0]?.opacity).toBeCloseTo(trailOpacity(2, 24), 10);
    expect(curves[2]?.hero).toBe(true);
  });

  it("fades ghosts monotonically and keeps the hero opaque", () => {
    expect(trailOpacity(0, 24)).toBe(1);
    expect(trailOpacity(24, 24)).toBeCloseTo(0.2, 10);
    expect(trailOpacity(1, 24)).toBeCloseTo(0.2 + 0.55 * (23 / 24) ** 0.8, 10);
    expect(trailOpacity(1, 24)).toBeGreaterThan(trailOpacity(12, 24));
    expect(trailOpacity(12, 24)).toBeGreaterThan(trailOpacity(24, 24));
    expect(trailOpacity(-4, 24)).toBe(1);
  });

  it("builds a polyline without moving the coordinates", () => {
    expect(
      polylinePath([
        { x: 0, y: 1 },
        { x: 2.5, y: 3 },
      ]),
    ).toBe("M0.00 1.00 L2.50 3.00");
    expect(polylinePath([])).toBe("");
  });

  it("returns nothing for an empty dataset", () => {
    expect(
      sampleRibbonTrail(
        {
          ...dataset,
          snapshots: [],
        },
        0,
        12,
      ),
    ).toEqual([]);
  });
});

describe("ribbon inversion", () => {
  it("matches 2s10s and keeps the long end off the filament", () => {
    dataset.snapshots.forEach((snapshot, index) => {
      const curves = sampleRibbonTrail(dataset, index, 0);
      const curve = curves[0];
      if (!curve) throw new Error(`missing ${snapshot.date}`);
      const inverted = isInverted2s10s(snapshot);
      expect(curve.inverted).toBe(inverted);
      expect(curve.spread2s10sPct < 0).toBe(inverted);
      expect(curve.spread2s10sPct).toBeCloseTo(
        requireYield(snapshot, 120) - requireYield(snapshot, 24),
        10,
      );

      for (const vertex of curve.vertices) {
        if (!inverted || vertex.maturityMonths > 120) {
          expect(vertex.inversion).toBe(0);
        }
      }

      const spans = spansForVertices(curve.vertices, curve.twoYearPct, curve.tenYearPct);
      for (const span of spans) {
        if (!inverted || span.midMaturity > 120) {
          expect(spanUsesInversion(span)).toBe(false);
        }
      }

      if (inverted) {
        const twoYear = curve.vertices.find(
          (vertex) => vertex.inspectable && vertex.maturityMonths === 24,
        );
        expect(twoYear?.inversion).toBeGreaterThan(0);
      }
    });
  });

  it("does not paint the 20-year magenta when it sits above an inverted 10-year", () => {
    for (const date of ["2000-08-01", "2023-07-01"] as const) {
      const { hero } = heroAt(date);
      expect(hero.inverted).toBe(true);
      const longEnd = hero.vertices.filter((vertex) => vertex.maturityMonths > 120);
      expect(longEnd.length).toBeGreaterThan(0);
      expect(longEnd.every((vertex) => vertex.inversion === 0)).toBe(true);
      const twentyYear = hero.vertices.find(
        (vertex) => vertex.inspectable && vertex.maturityMonths === 240,
      );
      expect(twentyYear && twentyYear.yieldPct).toBeGreaterThan(hero.tenYearPct);
      expect(twentyYear?.inversion).toBe(0);

      const spans = spansForVertices(hero.vertices, hero.twoYearPct, hero.tenYearPct);
      expect(
        spans.filter((span) => span.maturity0 >= 120).every((span) => !spanUsesInversion(span)),
      ).toBe(true);
      const fromTwoYear = spans.find((span) => Math.abs(span.maturity0 - 24) < 1e-6);
      expect(fromTwoYear && spanUsesInversion(fromTwoYear)).toBe(true);
    }
  });

  it("leaves an upward curve free of magenta", () => {
    const { hero } = heroAt("1993-10-01");
    expect(hero.inverted).toBe(false);
    expect(hero.spread2s10sPct).toBeGreaterThan(0);
    expect(hero.vertices.every((vertex) => vertex.inversion === 0)).toBe(true);
    const spans = spansForVertices(hero.vertices, hero.twoYearPct, hero.tenYearPct);
    expect(spans.every((span) => !spanUsesInversion(span))).toBe(true);
  });

  it("inspects standard tenors and refuses display samples", () => {
    const { hero } = heroAt("2023-07-01");
    const twoYear = hero.vertices.find(
      (vertex) => vertex.maturityMonths === 24 && vertex.inspectable,
    );
    const reading = twoYear ? inspectionFromVertex(hero, twoYear) : null;
    expect(reading).toMatchObject({
      date: "2023-07-01",
      maturityMonths: 24,
      yieldPct: 4.85,
      sourceType: "observed",
      inverted: true,
      regimeId: "tightening",
    });
    expect(reading && reading.spread2s10sPct).toBeLessThan(0);

    const display = hero.vertices.find((vertex) => !vertex.inspectable);
    expect(display).toBeTruthy();
    expect(display && inspectionFromVertex(hero, display)).toBeNull();
  });
});

describe("ribbon yield color", () => {
  it("is a cool-to-warm yield ramp and not the inversion magenta", () => {
    expect(yieldRibbonColor(0)).toBe("rgb(62 116 255)");
    expect(yieldRibbonColor(2)).toBe("rgb(53 208 232)");
    expect(yieldRibbonColor(18)).toBe("rgb(255 236 196)");
    expect(yieldRibbonColor(-3)).toBe(yieldRibbonColor(0));
    expect(yieldRibbonColor(40)).toBe(yieldRibbonColor(18));

    const low = yieldRibbonRgb(0);
    const high = yieldRibbonRgb(18);
    expect(low[2]).toBeGreaterThan(low[0]);
    expect(high[0]).toBeGreaterThan(high[2]);
    expect(low[2]).toBeGreaterThan(high[2]);
    expect(high[0]).toBeGreaterThan(low[0]);

    for (const yieldPct of [0, 1, 2, 4, 8, 12, 16, 18]) {
      const color = yieldRibbonColor(yieldPct);
      expect(color).not.toBe(INVERSION_CORE);
      expect(color).not.toBe(INVERSION_SHADOW);
      expect(color).not.toContain("255 92 138");
      expect(color).not.toContain("224 82 99");
    }
  });
});
