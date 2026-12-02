import { describe, expect, it } from "vitest";
import { datasetModeFromSearch } from "../data/datasetMode";
import { prototypeFromSearch, searchForPrototype } from "../prototypes/prototype";
import {
  LANDSCAPE_THEME_IDS,
  YIELD_RAMP_MAX,
  hexToRgb,
  landscapeCssVars,
  landscapeShaderLook,
  landscapeTheme,
  sampleYieldRamp,
  searchForTheme,
  srgbHexToLinear,
  srgbToLinearChannel,
  themeFromSearch,
  yieldRampBytes,
  yieldRampGradient,
  type LandscapeThemeId,
} from "./landscapeTheme";

function luminance(rgb: readonly [number, number, number]): number {
  const red = srgbToLinearChannel(rgb[0]);
  const green = srgbToLinearChannel(rgb[1]);
  const blue = srgbToLinearChannel(rgb[2]);
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(foreground: string, background: string): number {
  const lighter = Math.max(luminance(hexToRgb(foreground)), luminance(hexToRgb(background)));
  const darker = Math.min(luminance(hexToRgb(foreground)), luminance(hexToRgb(background)));
  return (lighter + 0.05) / (darker + 0.05);
}

describe("landscape theme query", () => {
  it("defaults to Alabaster & Emerald", () => {
    expect(themeFromSearch("")).toBe("alabaster");
    expect(themeFromSearch("?")).toBe("alabaster");
    expect(themeFromSearch("?theme=")).toBe("alabaster");
    expect(themeFromSearch("?theme=navy")).toBe("alabaster");
    expect(themeFromSearch("?theme=ALABASTER")).toBe("alabaster");
    expect(themeFromSearch("?theme=Editorial")).toBe("alabaster");
    expect(themeFromSearch("?prototype=landscape")).toBe("alabaster");
    expect(themeFromSearch("?prototype=heatmap")).toBe("alabaster");
  });

  it("parses the three study ids exactly", () => {
    expect(themeFromSearch("?theme=intaglio")).toBe("intaglio");
    expect(themeFromSearch("?theme=alabaster")).toBe("alabaster");
    expect(themeFromSearch("theme=editorial")).toBe("editorial");
    expect(themeFromSearch("?prototype=landscape&theme=editorial")).toBe("editorial");
    expect(themeFromSearch("?theme=alabaster&date=2023-07-03")).toBe("alabaster");
  });

  it("writes the theme and keeps prototype, dataset, and date", () => {
    const themed = searchForTheme("?prototype=ribbon&data=synthetic&date=2023-07-03", "alabaster");
    expect(themeFromSearch(themed)).toBe("alabaster");
    expect(prototypeFromSearch(themed)).toBe("ribbon");
    expect(datasetModeFromSearch(themed)).toBe("synthetic");
    expect(new URLSearchParams(themed.slice(1)).get("date")).toBe("2023-07-03");

    const landscaped = searchForPrototype(themed, "landscape");
    expect(themeFromSearch(landscaped)).toBe("alabaster");
    expect(prototypeFromSearch(landscaped)).toBe("landscape");
    expect(datasetModeFromSearch(landscaped)).toBe("synthetic");

    const back = searchForTheme(landscaped, "intaglio");
    expect(themeFromSearch(back)).toBe("intaglio");
    expect(prototypeFromSearch(back)).toBe("landscape");
    expect(datasetModeFromSearch(back)).toBe("synthetic");
  });

  it("drops an id outside the three studies", () => {
    const next = searchForTheme("?theme=editorial&prototype=heatmap", "nope" as LandscapeThemeId);
    expect(themeFromSearch(next)).toBe("alabaster");
    expect(prototypeFromSearch(next)).toBe("heatmap");
    expect(next.includes("nope")).toBe(false);
  });
});

describe("yield ramps", () => {
  it("locks the authored stops and the fixed 0–16 domain", () => {
    for (const id of LANDSCAPE_THEME_IDS) {
      const stops = landscapeTheme(id).stops;
      expect(stops[0]?.yieldPct).toBe(0);
      expect(stops[stops.length - 1]?.yieldPct).toBe(YIELD_RAMP_MAX);
      const yields = stops.map((band) => band.yieldPct);
      expect(yields).toEqual([...yields].sort((a, b) => a - b));
    }

    expect(sampleYieldRamp(0, "intaglio")).toEqual(hexToRgb("#F6F3E8"));
    expect(sampleYieldRamp(10, "intaglio")).toEqual(hexToRgb("#1E6B47"));
    expect(sampleYieldRamp(16, "intaglio")).toEqual(hexToRgb("#0B3B28"));
    expect(sampleYieldRamp(18, "intaglio")).toEqual(sampleYieldRamp(16, "intaglio"));
    expect(sampleYieldRamp(-2, "intaglio")).toEqual(sampleYieldRamp(0, "intaglio"));

    expect(sampleYieldRamp(0, "alabaster")).toEqual(hexToRgb("#F7FAF8"));
    expect(sampleYieldRamp(4, "alabaster")).toEqual(hexToRgb("#C7E8D4"));
    expect(sampleYieldRamp(8, "alabaster")).toEqual(hexToRgb("#4CA678"));
    expect(sampleYieldRamp(12, "alabaster")).toEqual(hexToRgb("#115E3B"));
    expect(sampleYieldRamp(16, "alabaster")).toEqual(hexToRgb("#062E1D"));

    expect(landscapeTheme("editorial").ramp).toBe("stepped");
    expect(landscapeTheme("editorial").stops.map((band) => band.yieldPct)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16,
    ]);
    expect(sampleYieldRamp(0, "editorial")).toEqual(hexToRgb("#FFFFFF"));
    expect(sampleYieldRamp(14, "editorial")).toEqual(hexToRgb("#0D2E20"));
    expect(sampleYieldRamp(16, "editorial")).toEqual(hexToRgb("#071911"));
  });

  it("smooths intaglio with smoothstep and steps editorial inside each percent", () => {
    const left = hexToRgb("#F6F3E8");
    const right = hexToRgb("#D7EBDD");
    const t = 0.25;
    const smooth = t * t * (3 - 2 * t);
    const sample = sampleYieldRamp(0.5, "intaglio");
    expect(sample[0]).toBeCloseTo(left[0] + (right[0] - left[0]) * smooth, 6);
    expect(sample[1]).toBeCloseTo(left[1] + (right[1] - left[1]) * smooth, 6);
    expect(sample[2]).toBeCloseTo(left[2] + (right[2] - left[2]) * smooth, 6);

    const band = landscapeTheme("editorial").stops.find((stop) => stop.yieldPct === 4);
    expect(band).toBeDefined();
    expect(sampleYieldRamp(4, "editorial")).toEqual([band!.rgb[0], band!.rgb[1], band!.rgb[2]]);
    expect(sampleYieldRamp(4.2, "editorial")).toEqual(sampleYieldRamp(4.99, "editorial"));
    expect(sampleYieldRamp(4.99, "editorial")).not.toEqual(sampleYieldRamp(5, "editorial"));
  });

  it("is deterministic, monotonic in lightness, and distinct across studies", () => {
    expect(sampleYieldRamp(6.25, "alabaster")).toEqual(sampleYieldRamp(6.25, "alabaster"));
    expect(yieldRampBytes("editorial")).toEqual(yieldRampBytes("editorial"));

    for (const id of LANDSCAPE_THEME_IDS) {
      let previous = Number.POSITIVE_INFINITY;
      for (let yieldPct = 0; yieldPct <= YIELD_RAMP_MAX; yieldPct += 0.25) {
        const next = luminance(sampleYieldRamp(yieldPct, id));
        expect(next).toBeLessThanOrEqual(previous + 1e-4);
        previous = next;
      }
      expect(luminance(sampleYieldRamp(0, id))).toBeGreaterThan(
        luminance(sampleYieldRamp(16, id)) + 0.35,
      );
    }

    expect(sampleYieldRamp(8, "intaglio")).not.toEqual(sampleYieldRamp(8, "alabaster"));
    expect(sampleYieldRamp(8, "alabaster")).not.toEqual(sampleYieldRamp(8, "editorial"));
    expect(sampleYieldRamp(8, "intaglio")).not.toEqual(sampleYieldRamp(8, "editorial"));
  });

  it("builds a css ramp that repeats the stop colors", () => {
    expect(yieldRampGradient("alabaster")).toContain("rgb(76 166 120)");
    expect(yieldRampGradient("intaglio")).toContain("rgb(30 107 71)");
    expect(yieldRampGradient("editorial")).toContain("rgb(255 255 255) 0%");
    expect(yieldRampGradient("editorial")).toContain("rgb(13 46 32)");
  });
});

describe("study chrome", () => {
  it("locks the banknote, gallery, and reserve inks", () => {
    expect(landscapeTheme("intaglio").ground).toBe("#F6F4EC");
    expect(landscapeTheme("intaglio").groundDeep).toBe("#EFECE1");
    expect(landscapeTheme("intaglio").accent).toBe("#B8422A");
    expect(landscapeTheme("alabaster").ground).toBe("#FAFBF9");
    expect(landscapeTheme("alabaster").accent).toBe("#9E1F47");
    expect(landscapeTheme("editorial").ground).toBe("#FFFFFF");
    expect(landscapeTheme("editorial").ink).toBe("#0D2E20");
    expect(landscapeTheme("editorial").accent).toBe("#B42318");
    expect(landscapeTheme("editorial").brass).toBe("#B5892E");
    expect(landscapeTheme("editorial").slice).toBe("#B5892E");

    expect(landscapeShaderLook("intaglio").study).toBe(0);
    expect(landscapeShaderLook("alabaster").study).toBe(1);
    expect(landscapeShaderLook("editorial").study).toBe(2);
    expect(landscapeShaderLook("intaglio").accent).toEqual(srgbHexToLinear("#B8422A"));
    expect(landscapeShaderLook("alabaster").accent).toEqual(srgbHexToLinear("#9E1F47"));
    expect(landscapeShaderLook("editorial").accent).toEqual(srgbHexToLinear("#B42318"));
    expect(landscapeShaderLook("editorial").brass).toEqual(srgbHexToLinear("#B5892E"));
    expect(landscapeShaderLook("editorial").slice).toEqual(landscapeShaderLook("editorial").brass);
    expect(landscapeShaderLook("intaglio").fog).toEqual(srgbHexToLinear("#EFECE1"));
    expect(landscapeShaderLook("intaglio").rampMax).toBe(16);

    for (const look of LANDSCAPE_THEME_IDS.map((id) => landscapeShaderLook(id))) {
      expect(Math.hypot(...look.keyDir)).toBeCloseTo(1, 6);
      expect(Math.hypot(...look.fillDir)).toBeCloseTo(1, 6);
    }

    expect(landscapeCssVars("intaglio")["--land-accent"]).toBe("#B8422A");
    expect(landscapeCssVars("editorial")["--land-ink"]).toBe("#0D2E20");
    expect(landscapeCssVars("alabaster")["--land-ground"]).toBe("#FAFBF9");
  });

  it("keeps text, accent, and the synthetic badge at WCAG AA on each ground", () => {
    for (const id of LANDSCAPE_THEME_IDS) {
      const spec = landscapeTheme(id);
      expect(contrast(spec.ink, spec.ground)).toBeGreaterThanOrEqual(7);
      expect(contrast(spec.inkSoft, spec.ground)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(spec.muted, spec.ground)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(spec.accent, spec.ground)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(spec.emerald, spec.ground)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(spec.onEmerald, spec.emerald)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(spec.amberInk, spec.amber)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(spec.axis, spec.ground)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
