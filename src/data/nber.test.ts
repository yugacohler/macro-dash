import { describe, expect, it } from "vitest";
import { episodeAt, inversionEpisodes } from "./inversionEpisodes";
import {
  NBER_CONTRACTIONS,
  NBER_SOURCE,
  contractionIndexSpan,
  contractionsOverlapping,
  recessionOn,
} from "./nber";
import type { YieldCurveSnapshot } from "./types";

function curve(date: string, twoYear: number | null, tenYear: number | null): YieldCurveSnapshot {
  const observations = [];
  if (twoYear !== null) {
    observations.push({
      date,
      maturityMonths: 24,
      yieldPct: twoYear,
      sourceType: "observed" as const,
    });
  }
  if (tenYear !== null) {
    observations.push({
      date,
      maturityMonths: 120,
      yieldPct: tenYear,
      sourceType: "observed" as const,
    });
  }
  return { date, regimeId: "test", observations };
}

describe("NBER contractions", () => {
  it("lists only the four committee contractions inside 1990–2026", () => {
    expect(NBER_SOURCE).toBe("NBER Business Cycle Dating Committee");
    expect(NBER_CONTRACTIONS.map((contraction) => contraction.label)).toEqual([
      "Jul 1990–Mar 1991",
      "Mar 2001–Nov 2001",
      "Dec 2007–Jun 2009",
      "Feb 2020–Apr 2020",
    ]);
  });

  it("includes the peak month and the trough month, and nothing outside them", () => {
    expect(recessionOn("1990-06-30")).toBeNull();
    expect(recessionOn("1990-07-01")?.id).toBe("1990");
    expect(recessionOn("1991-03-31")?.id).toBe("1990");
    expect(recessionOn("1991-04-01")).toBeNull();

    expect(recessionOn("2001-02-28")).toBeNull();
    expect(recessionOn("2001-03-01")?.id).toBe("2001");
    expect(recessionOn("2001-11-30")?.id).toBe("2001");
    expect(recessionOn("2001-12-01")).toBeNull();

    expect(recessionOn("2007-11-30")).toBeNull();
    expect(recessionOn("2007-12-01")?.id).toBe("2008");
    expect(recessionOn("2008-11-20")?.id).toBe("2008");
    expect(recessionOn("2009-06-30")?.id).toBe("2008");
    expect(recessionOn("2009-07-01")).toBeNull();

    expect(recessionOn("2020-01-31")).toBeNull();
    expect(recessionOn("2020-02-01")?.id).toBe("2020");
    expect(recessionOn("2020-03-09")?.id).toBe("2020");
    expect(recessionOn("2020-04-30")?.id).toBe("2020");
    expect(recessionOn("2020-05-01")).toBeNull();

    expect(recessionOn("1981-06-01")).toBeNull();
    expect(recessionOn("2023-07-03")).toBeNull();
    expect(recessionOn("2026-11-30")).toBeNull();
  });

  it("reports overlap of a window with the official spans", () => {
    expect(contractionsOverlapping("2007-01-01", "2007-11-30")).toEqual([]);
    expect(contractionsOverlapping("2007-06-01", "2008-01-15").map((item) => item.id)).toEqual([
      "2008",
    ]);
    expect(contractionsOverlapping("2020-04-30", "2020-04-30").map((item) => item.id)).toEqual([
      "2020",
    ]);
    expect(contractionsOverlapping("1990-01-01", "2026-12-31")).toHaveLength(4);
    expect(contractionsOverlapping("2020-05-01", "2020-02-01").map((item) => item.id)).toEqual([
      "2020",
    ]);
  });

  it("maps a contraction onto the dates that fall inside it", () => {
    const dates = ["2020-01-31", "2020-02-28", "2020-03-31", "2020-04-30", "2020-05-29"];
    const covid = NBER_CONTRACTIONS.find((contraction) => contraction.id === "2020");
    if (!covid) throw new Error("missing 2020 contraction");
    expect(contractionIndexSpan(dates, covid)).toEqual({ start: 1, end: 3 });
    const early = NBER_CONTRACTIONS[0];
    if (!early) throw new Error("missing 1990 contraction");
    expect(contractionIndexSpan(dates, early)).toBeNull();
  });
});

describe("2s10s inversion episodes", () => {
  const series = [
    curve("2022-01-03", 1, 2),
    curve("2022-01-04", 2, 1),
    curve("2022-01-05", 2.5, 1),
    curve("2022-01-06", null, 1),
    curve("2022-01-07", 1, 1),
    curve("2022-01-10", 3, 1),
  ];

  it("breaks a run on an unpublished tenor, a flat spread, or a positive spread", () => {
    expect(inversionEpisodes(series)).toEqual([
      { start: "2022-01-04", end: "2022-01-05", startIndex: 1, endIndex: 2 },
      { start: "2022-01-10", end: "2022-01-10", startIndex: 5, endIndex: 5 },
    ]);
  });

  it("looks up the episode that contains an index", () => {
    const episodes = inversionEpisodes(series);
    expect(episodeAt(episodes, 1)?.start).toBe("2022-01-04");
    expect(episodeAt(episodes, 2)?.end).toBe("2022-01-05");
    expect(episodeAt(episodes, 0)).toBeNull();
    expect(episodeAt(episodes, 3)).toBeNull();
    expect(episodeAt(episodes, 4)).toBeNull();
    expect(episodeAt(episodes, 5)?.start).toBe("2022-01-10");
  });
});
