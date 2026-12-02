import { describe, expect, it } from "vitest";
import { datasetModeFromSearch } from "./datasetMode";
import { prototypeFromSearch } from "../prototypes/prototype";
import { themeFromSearch } from "../scene/landscapeTheme";
import {
  COMPARISON_STROKES,
  addCalendarMonths,
  compareDatesFromSearch,
  dateFromSearch,
  pinDate,
  searchWithExplorer,
  stepCalendarMonths,
  stepSnapshots,
  tenorDeltaBp,
  togglePinned,
  unpinDate,
} from "./comparison";
import { formatDeltaBp } from "../lib/format";
import type { YieldCurveSnapshot, YieldObservation } from "./types";

function curve(
  date: string,
  yields: readonly (readonly [number, number | null])[],
): YieldCurveSnapshot {
  const observations: YieldObservation[] = [];
  for (const [maturityMonths, yieldPct] of yields) {
    if (yieldPct === null) continue;
    observations.push({ date, maturityMonths, yieldPct, sourceType: "observed" });
  }
  return { date, regimeId: "test", observations };
}

describe("comparison basis points", () => {
  const active = curve("2023-07-03", [
    [1.5, null],
    [4, 5.52],
    [24, 4.94],
    [120, 3.86],
  ]);
  const pinned = curve("2020-03-09", [
    [1.5, null],
    [4, null],
    [24, 0.38],
    [120, 0.54],
    [360, 0.99],
  ]);

  it("subtracts the pinned yield from the active yield", () => {
    expect(tenorDeltaBp(active, pinned, 24)).toBe(456);
    expect(tenorDeltaBp(active, pinned, 120)).toBe(332);
    expect(tenorDeltaBp(pinned, active, 120)).toBe(-332);
    expect(formatDeltaBp(345)).toBe("+345 bp");
    expect(formatDeltaBp(-42)).toBe("−42 bp");
    expect(formatDeltaBp(0)).toBe("0 bp");
  });

  it("returns a blank when either tenor was not published", () => {
    expect(tenorDeltaBp(active, pinned, 1.5)).toBeNull();
    expect(tenorDeltaBp(active, pinned, 4)).toBeNull();
    expect(tenorDeltaBp(active, pinned, 360)).toBeNull();
    expect(tenorDeltaBp(active, pinned, 2)).toBeNull();
    expect(tenorDeltaBp(undefined, pinned, 24)).toBeNull();
    expect(formatDeltaBp(null)).toBe("—");
    expect(formatDeltaBp(Number.NaN)).toBe("—");
  });

  it("keeps comparison strokes off the burgundy inversion filament", () => {
    expect(COMPARISON_STROKES).toEqual(["#5C7A6E", "#3E5964"]);
    expect(COMPARISON_STROKES).not.toContain("#9E1F47");
    expect(COMPARISON_STROKES[0]).not.toBe(COMPARISON_STROKES[1]);
  });
});

describe("pinned dates", () => {
  it("pins up to two dates and removes in one step", () => {
    const first = pinDate([], "2007-02-27");
    const second = pinDate(first, "2020-03-09");
    expect(second).toEqual(["2007-02-27", "2020-03-09"]);
    expect(pinDate(second, "2023-07-03")).toBe(second);
    expect(pinDate(second, "2007-02-27")).toBe(second);
    expect(unpinDate(second, "2007-02-27")).toEqual(["2020-03-09"]);
    expect(togglePinned(second, "2020-03-09")).toEqual(["2007-02-27"]);
    expect(togglePinned(["2007-02-27"], "2020-03-09")).toEqual(["2007-02-27", "2020-03-09"]);
    expect(pinDate([], "2020-13-40")).toEqual([]);
  });
});

describe("explorer query", () => {
  it("reads a date and up to two comparison dates", () => {
    expect(dateFromSearch("")).toBeNull();
    expect(dateFromSearch("?date=2023-07-03")).toBe("2023-07-03");
    expect(dateFromSearch("?date=2020-13-40")).toBeNull();
    expect(compareDatesFromSearch("")).toEqual([]);
    expect(compareDatesFromSearch("?compare=2020-03-09")).toEqual(["2020-03-09"]);
    expect(compareDatesFromSearch("?date=2023-07-03&compare=2007-02-27,2020-03-09")).toEqual([
      "2007-02-27",
      "2020-03-09",
    ]);
    expect(compareDatesFromSearch("?compare=2007-02-27%2C2020-03-09")).toEqual([
      "2007-02-27",
      "2020-03-09",
    ]);
    expect(
      compareDatesFromSearch("?compare=nope,2020-03-09,2020-03-09,2023-07-03,1990-01-02"),
    ).toEqual(["2020-03-09", "2023-07-03"]);
  });

  it("writes date and compare without dropping prototype, theme, or dataset", () => {
    const next = searchWithExplorer("?prototype=heatmap&theme=editorial&data=synthetic", {
      date: "2023-07-03",
      compare: ["2020-03-09", "2007-02-27"],
    });
    const params = new URLSearchParams(next.slice(1));
    expect(params.get("date")).toBe("2023-07-03");
    expect(params.get("compare")).toBe("2020-03-09,2007-02-27");
    expect(prototypeFromSearch(next)).toBe("heatmap");
    expect(themeFromSearch(next)).toBe("editorial");
    expect(datasetModeFromSearch(next)).toBe("synthetic");
    expect(compareDatesFromSearch(next)).toEqual(["2020-03-09", "2007-02-27"]);
    expect(dateFromSearch(next)).toBe("2023-07-03");

    const cleared = searchWithExplorer(next, { compare: [] });
    const clearedParams = new URLSearchParams(cleared.slice(1));
    expect(clearedParams.get("compare")).toBeNull();
    expect(clearedParams.get("date")).toBe("2023-07-03");
    expect(clearedParams.get("data")).toBe("synthetic");

    const replaced = searchWithExplorer(next, { date: "2020-03-09", compare: ["2023-07-03"] });
    expect(dateFromSearch(replaced)).toBe("2020-03-09");
    expect(compareDatesFromSearch(replaced)).toEqual(["2023-07-03"]);
  });
});

describe("calendar steps", () => {
  const dates = ["2023-01-31", "2023-02-28", "2023-03-31", "2023-05-01"];

  it("steps one observation and clamps at the ends", () => {
    expect(stepSnapshots(10, 0, -1)).toBe(0);
    expect(stepSnapshots(10, 0, 1)).toBe(1);
    expect(stepSnapshots(10, 9, 1)).toBe(9);
  });

  it("moves by calendar month and clamps the day into the month", () => {
    expect(addCalendarMonths("2023-01-31", 1)).toBe("2023-02-28");
    expect(addCalendarMonths("2024-01-31", 1)).toBe("2024-02-29");
    expect(addCalendarMonths("2023-03-31", -1)).toBe("2023-02-28");
    expect(stepCalendarMonths(dates, 0, 1)).toBe(1);
    expect(stepCalendarMonths(dates, 2, -1)).toBe(1);
    expect(stepCalendarMonths(dates, 2, 1)).toBe(3);
    expect(stepCalendarMonths(dates, 0, -1)).toBe(0);
    expect(stepCalendarMonths(dates, 3, 1)).toBe(3);
  });
});
