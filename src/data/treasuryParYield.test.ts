import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { buildSyntheticYieldCurve } from "./syntheticYieldCurve.ts";
import {
  STRUCTURAL_FACTS,
  TREASURY_CSV_URL_TEMPLATE,
  TREASURY_TENORS,
  buildTreasuryParYieldDataset,
  canonicalYieldTable,
  cellsOn,
  isThirtyYearGap,
  isWeekendIso,
  loadTreasuryParYieldDataset,
  methodologyFor,
  normalizeTreasuryDate,
  observedSnapshot,
  parseTreasuryCsv,
  serializeTreasuryParYieldDataset,
  sha256Hex,
  treasuryTenorForHeader,
  treasuryYearCsvUrl,
  yieldOn,
  type TreasuryTenorId,
  type TreasuryYearSource,
} from "./treasuryParYield.ts";

const fixtureDir = join(dirname(fileURLToPath(import.meta.url)), "fixtures/treasury");
const snapshotPath = join(
  dirname(fileURLToPath(import.meta.url)),
  "../../public/data/treasury-par-yields-daily.json",
);

/**
 * Hand-verified against the official yearly CSVs retrieved 2026-12-01.
 * These are the reference prints. They are not generated values.
 */
const OFFICIAL_PRINTS: readonly {
  date: string;
  tenor: TreasuryTenorId;
  yieldPct: number | null;
}[] = [
  { date: "1990-01-02", tenor: "3M", yieldPct: 7.83 },
  { date: "1990-01-02", tenor: "30Y", yieldPct: 8 },
  { date: "1990-01-02", tenor: "20Y", yieldPct: null },
  { date: "1990-01-02", tenor: "1M", yieldPct: null },
  { date: "1993-09-30", tenor: "20Y", yieldPct: null },
  { date: "1993-10-01", tenor: "20Y", yieldPct: 6.12 },
  { date: "2001-07-30", tenor: "1M", yieldPct: null },
  { date: "2001-07-31", tenor: "1M", yieldPct: 3.67 },
  { date: "2002-02-15", tenor: "30Y", yieldPct: 5.37 },
  { date: "2002-02-19", tenor: "30Y", yieldPct: null },
  { date: "2006-02-08", tenor: "30Y", yieldPct: null },
  { date: "2006-02-09", tenor: "30Y", yieldPct: 4.51 },
  { date: "2008-12-10", tenor: "1M", yieldPct: 0 },
  { date: "2008-12-10", tenor: "3M", yieldPct: null },
  { date: "2008-12-18", tenor: "3M", yieldPct: null },
  { date: "2008-12-24", tenor: "3M", yieldPct: null },
  { date: "2010-10-08", tenor: "10Y", yieldPct: 2.41 },
  { date: "2010-10-11", tenor: "1M", yieldPct: null },
  { date: "2010-10-11", tenor: "10Y", yieldPct: null },
  { date: "2010-10-11", tenor: "30Y", yieldPct: null },
  { date: "2010-10-12", tenor: "10Y", yieldPct: 2.44 },
  { date: "2018-10-15", tenor: "2M", yieldPct: null },
  { date: "2018-10-16", tenor: "2M", yieldPct: 2.22 },
  { date: "2021-12-03", tenor: "10Y", yieldPct: 1.35 },
  { date: "2021-12-06", tenor: "10Y", yieldPct: 1.43 },
  { date: "2022-10-18", tenor: "4M", yieldPct: null },
  { date: "2022-10-19", tenor: "4M", yieldPct: 4.32 },
  { date: "2025-02-14", tenor: "1.5M", yieldPct: null },
  { date: "2025-02-18", tenor: "1.5M", yieldPct: 4.41 },
];

function fixtureCsv(year: number): string {
  return readFileSync(join(fixtureDir, `${year}.csv`), "utf8");
}

async function sourceFromCsv(year: number, csv: string): Promise<TreasuryYearSource> {
  return {
    year,
    url: treasuryYearCsvUrl(year),
    sha256: await sha256Hex(csv),
    csv,
  };
}

async function excerpt(year: number, csv = fixtureCsv(year)) {
  return buildTreasuryParYieldDataset([await sourceFromCsv(year, csv)], {
    retrievedOn: "2026-12-01",
    history: "excerpt",
  });
}

describe("Treasury CSV parsing", () => {
  it("maps tenor headers, including the short bill and bond labels", () => {
    expect(treasuryTenorForHeader("1 Mo")).toBe("1M");
    expect(treasuryTenorForHeader("1.5 Mo")).toBe("1.5M");
    expect(treasuryTenorForHeader("1.5 Month")).toBe("1.5M");
    expect(treasuryTenorForHeader("2 Mo")).toBe("2M");
    expect(treasuryTenorForHeader("4 Mo")).toBe("4M");
    expect(treasuryTenorForHeader("20 Yr")).toBe("20Y");
    expect(treasuryTenorForHeader("30 Yr")).toBe("30Y");
    expect(treasuryTenorForHeader("  10   YR. ")).toBe("10Y");
  });

  it("normalizes MM/DD/YYYY and ISO dates and rejects calendar impossibilities", () => {
    expect(normalizeTreasuryDate("01/02/1990")).toBe("1990-01-02");
    expect(normalizeTreasuryDate("1990-01-02")).toBe("1990-01-02");
    expect(normalizeTreasuryDate("2/18/2025")).toBe("2025-02-18");
    expect(() => normalizeTreasuryDate("02/31/1990")).toThrow(/Invalid calendar date/);
    expect(() => normalizeTreasuryDate("1990/01/02")).toThrow(/Unrecognized Treasury date/);
  });

  it("parses an official 1990 excerpt without inventing later tenors", async () => {
    const dataset = await excerpt(1990);
    expect(dataset.isSynthetic).toBe(false);
    expect(dataset.units).toBe("percent_per_annum");
    expect(dataset.dates).toEqual(["1990-01-02", "1990-12-31"]);
    expect(yieldOn(dataset, "1990-01-02", "3M")).toBe(7.83);
    expect(yieldOn(dataset, "1990-01-02", "30Y")).toBe(8);
    expect(yieldOn(dataset, "1990-01-02", "20Y")).toBeNull();
    expect(yieldOn(dataset, "1990-01-02", "1M")).toBeNull();
    expect(yieldOn(dataset, "1990-01-02", "1.5M")).toBeNull();
    expect(yieldOn(dataset, "1990-01-02", "2M")).toBeNull();
    expect(yieldOn(dataset, "1990-01-02", "4M")).toBeNull();
  });

  it("accepts the 1.5 Mo alias and the long month and year labels", async () => {
    const aliased = fixtureCsv(2025)
      .replaceAll('"1.5 Month"', '"1.5 Mo"')
      .replaceAll('"2 Mo"', '"2 Month"')
      .replaceAll('"4 Mo"', '"4 Month"')
      .replaceAll('"20 Yr"', '"20 Year"')
      .replaceAll('"30 Yr"', '"30 Year"');
    const dataset = await excerpt(2025, aliased);
    expect(yieldOn(dataset, "2025-02-18", "1.5M")).toBe(4.41);
    expect(yieldOn(dataset, "2025-02-18", "2M")).toBe(4.38);
    expect(yieldOn(dataset, "2025-02-18", "4M")).toBe(4.37);
    expect(yieldOn(dataset, "2025-02-18", "20Y")).toBe(4.83);
    expect(yieldOn(dataset, "2025-02-18", "30Y")).toBe(4.77);
    expect(yieldOn(dataset, "2025-02-14", "1.5M")).toBeNull();
  });

  it("keeps a blank cell null and keeps a printed zero", async () => {
    const dataset = await excerpt(2008);
    expect(yieldOn(dataset, "2008-12-10", "1M")).toBe(0);
    expect(yieldOn(dataset, "2008-12-10", "3M")).toBeNull();
    expect(yieldOn(dataset, "2008-12-18", "3M")).toBeNull();
    expect(yieldOn(dataset, "2008-12-24", "3M")).toBeNull();
    const cells = cellsOn(dataset, "2008-12-10");
    const threeMonth = cells.find((cell) => cell.maturityMonths === 3);
    const oneMonth = cells.find((cell) => cell.maturityMonths === 1);
    expect(threeMonth).toMatchObject({ yieldPct: null, sourceType: "missing" });
    expect(oneMonth).toMatchObject({ yieldPct: 0, sourceType: "observed" });
  });

  it("does not borrow neighboring prints when a whole row is blank", async () => {
    const dataset = await excerpt(2010);
    expect(yieldOn(dataset, "2010-10-08", "10Y")).toBe(2.41);
    expect(yieldOn(dataset, "2010-10-12", "10Y")).toBe(2.44);
    for (const cell of cellsOn(dataset, "2010-10-11")) {
      expect(cell.yieldPct).toBeNull();
      expect(cell.sourceType).toBe("missing");
    }
    expect(observedSnapshot(dataset, "2010-10-11").observations).toEqual([]);
  });

  it("treats a missing 30-year column in 2003 as null rather than zero", async () => {
    const parsed = parseTreasuryCsv(fixtureCsv(2003), { year: 2003 });
    expect(parsed.tenorIds).not.toContain("30Y");
    const dataset = await excerpt(2003);
    expect(yieldOn(dataset, "2003-01-02", "30Y")).toBeNull();
    expect(yieldOn(dataset, "2003-12-31", "30Y")).toBeNull();
    expect(yieldOn(dataset, "2003-01-02", "1M")).toBe(1.18);
    expect(isThirtyYearGap("2003-06-01")).toBe(true);
  });

  it("preserves the 20-year introduction and the 30-year gap edges", async () => {
    const twentyYear = await excerpt(1993);
    expect(yieldOn(twentyYear, "1993-09-30", "20Y")).toBeNull();
    expect(yieldOn(twentyYear, "1993-10-01", "20Y")).toBe(6.12);

    const beforeGap = await excerpt(2002);
    expect(yieldOn(beforeGap, "2002-02-15", "30Y")).toBe(5.37);
    expect(yieldOn(beforeGap, "2002-02-19", "30Y")).toBeNull();

    const afterGap = await excerpt(2006);
    expect(yieldOn(afterGap, "2006-02-08", "30Y")).toBeNull();
    expect(yieldOn(afterGap, "2006-02-09", "30Y")).toBe(4.51);
  });

  it("does not insert dates that the CSV did not publish", async () => {
    const dataset = await buildTreasuryParYieldDataset(
      [await sourceFromCsv(1990, fixtureCsv(1990)), await sourceFromCsv(1993, fixtureCsv(1993))],
      { retrievedOn: "2026-12-01", history: "excerpt" },
    );
    expect(dataset.dates).toEqual(["1990-01-02", "1990-12-31", "1993-09-30", "1993-10-01"]);
    expect(dataset.history).toBe("excerpt");
  });

  it("reads an ISO date, a BOM, and CRLF as the same official row", async () => {
    const csv = `\uFEFF${fixtureCsv(1990).replaceAll("\n", "\r\n").replace("01/02/1990", "1990-01-02")}`;
    const dataset = await excerpt(1990, csv);
    expect(yieldOn(dataset, "1990-01-02", "3M")).toBe(7.83);
    expect(yieldOn(dataset, "1990-01-02", "7Y")).toBe(7.98);
  });

  it("rejects malformed official files instead of coercing them", async () => {
    const header = 'Date,"3 Mo","30 Yr"\n';
    await expect(excerpt(1990, `${header}02/31/1990,7.83,8.00\n`)).rejects.toThrow(
      /Invalid calendar date/,
    );
    await expect(
      excerpt(1990, `${header}01/02/1990,7.83,8.00\n01/02/1990,7.83,8.00\n`),
    ).rejects.toThrow(/Duplicate Treasury observation date/);
    await expect(excerpt(1990, `${header}01/02/1990,abc,8.00\n`)).rejects.toThrow(
      /Unrecognized Treasury yield cell/,
    );
    await expect(excerpt(1990, `${header}01/02/1990,7.825,8.00\n`)).rejects.toThrow(
      /Refusing to round/,
    );
    await expect(excerpt(1990, `${header}01/02/1990,30.01,8.00\n`)).rejects.toThrow(
      /outside 0–30%/,
    );
    await expect(excerpt(1990, `${header}01/02/1990,-0.01,8.00\n`)).rejects.toThrow(
      /outside 0–30%/,
    );
    await expect(excerpt(1990, `${header}01/06/1990,7.83,8.00\n`)).rejects.toThrow(/weekend/);
    await expect(excerpt(1990, 'Date,"9 Yr"\n01/02/1990,7.83\n')).rejects.toThrow(
      /Unrecognized Treasury tenor header/,
    );
    await expect(excerpt(1990, `${header}01/02/1990,7.83\n`)).rejects.toThrow(/cells/);
    await expect(excerpt(1990, 'Date,"3 Mo"\n"01/02/1990,7.83\n')).rejects.toThrow(
      /unterminated quote/,
    );
    await expect(excerpt(1990, `${header}01/02/1991,7.83,8.00\n`)).rejects.toThrow(/outside 1990/);
  });

  it("treats N/A and Not published as missing and does not treat an empty cell as zero", () => {
    const parsed = parseTreasuryCsv(
      'Date,"3 Mo","30 Yr"\n01/02/1990,N/A,\n01/03/1990,Not published,not published\n',
      { year: 1990 },
    );
    expect(parsed.rows[0]?.values.get("3M")).toBeNull();
    expect(parsed.rows[0]?.values.get("30Y")).toBeNull();
    expect(parsed.rows[1]?.values.get("3M")).toBeNull();
    expect(parsed.rows[1]?.values.get("30Y")).toBeNull();
  });

  it("rejects a header-only file unless an unpublished future year is allowed", () => {
    const header = 'Date,"3 Mo","30 Yr"\n';
    expect(() => parseTreasuryCsv(header, { year: 1990 })).toThrow(/no observation rows/);
    expect(parseTreasuryCsv(header, { year: 1990, allowEmpty: true })).toEqual({
      tenorIds: ["3M", "30Y"],
      rows: [],
    });
  });
});

describe("Treasury methodology and serialization", () => {
  it("switches from the Hermite spline to monotone convex on 2021-12-06", async () => {
    expect(STRUCTURAL_FACTS.monotoneConvexSwitch).toBe("2021-12-06");
    expect(methodologyFor("2021-12-03")).toBe("quasi-cubic-hermite");
    expect(methodologyFor("2021-12-05")).toBe("quasi-cubic-hermite");
    expect(methodologyFor("2021-12-06")).toBe("monotone-convex");
    expect(isWeekendIso("2021-12-04")).toBe(true);
    expect(isWeekendIso("2021-12-06")).toBe(false);

    const dataset = await excerpt(2021);
    expect(dataset.methodologyRegimes.map((regime) => regime.id)).toEqual([
      "quasi-cubic-hermite",
      "monotone-convex",
    ]);
    expect(observedSnapshot(dataset, "2021-12-03").regimeId).toBe("quasi-cubic-hermite");
    expect(observedSnapshot(dataset, "2021-12-06").regimeId).toBe("monotone-convex");
    expect(yieldOn(dataset, "2021-12-03", "10Y")).toBe(1.35);
    expect(yieldOn(dataset, "2021-12-06", "10Y")).toBe(1.43);
  });

  it("round-trips an excerpt and keeps the official two-decimal print", async () => {
    const dataset = await excerpt(1990);
    const text = serializeTreasuryParYieldDataset(dataset);
    expect(text).toContain(
      '["1990-01-02",null,null,null,7.83,null,7.89,7.81,7.87,7.90,7.87,7.98,7.94,null,8.00]',
    );
    const loaded = await loadTreasuryParYieldDataset(text);
    expect(serializeTreasuryParYieldDataset(loaded)).toBe(text);
    expect(loaded.contentSha256).toBe(dataset.contentSha256);
    expect(yieldOn(loaded, "1990-01-02", "30Y")).toBe(8);
    expect(yieldOn(loaded, "1990-01-02", "3Y")).toBe(7.9);
  });

  it("is deterministic for the same CSV bytes", async () => {
    const first = await excerpt(2022);
    const second = await excerpt(2022);
    expect(second.contentSha256).toBe(first.contentSha256);
    expect(serializeTreasuryParYieldDataset(second)).toBe(serializeTreasuryParYieldDataset(first));
    expect(yieldOn(first, "2022-10-18", "4M")).toBeNull();
    expect(yieldOn(first, "2022-10-19", "4M")).toBe(4.32);
  });

  it("points at the official yearly CSV URL", () => {
    expect(treasuryYearCsvUrl(1990)).toBe(TREASURY_CSV_URL_TEMPLATE.replaceAll("<YEAR>", "1990"));
    expect(treasuryYearCsvUrl(2026)).toContain(
      "/daily-treasury-rates.csv/2026/all?type=daily_treasury_yield_curve&field_tdr_date_value=2026&page&_format=csv",
    );
    expect(() => treasuryYearCsvUrl(1970)).toThrow(/out of range/);
  });

  it("leaves the synthetic prototype dataset untouched", () => {
    const synthetic = buildSyntheticYieldCurve();
    expect(synthetic.isSynthetic).toBe(true);
    expect(synthetic.id).toBe("synthetic-us-treasury-regimes-v1");
    expect(
      synthetic.snapshots[0]?.observations.every((observation) => observation.yieldPct !== null),
    ).toBe(true);
  });
});

describe("committed Treasury par yield snapshot", () => {
  const text = readFileSync(snapshotPath, "utf8");

  it("matches the official reference prints and keeps every structural gap", async () => {
    const dataset = await loadTreasuryParYieldDataset(text);
    expect(dataset.history).toBe("full");
    expect(dataset.isSynthetic).toBe(false);
    expect(dataset.units).toBe("percent_per_annum");
    expect(dataset.provenance).toContain("U.S. Department of the Treasury");
    expect(dataset.provenance).toContain("17 U.S.C. § 105");
    expect(dataset.provenance).toContain("percent per annum");
    expect(dataset.structuralFacts).toEqual({
      seriesStart: "1990-01-02",
      twentyYearIntroduced: "1993-10-01",
      oneMonthIntroduced: "2001-07-31",
      thirtyYearLastBeforeGap: "2002-02-15",
      thirtyYearResumed: "2006-02-09",
      twoMonthIntroduced: "2018-10-16",
      fourMonthIntroduced: "2022-10-19",
      oneAndHalfMonthIntroduced: "2025-02-18",
      monotoneConvexSwitch: "2021-12-06",
    });
    expect(dataset.dates[0]).toBe("1990-01-02");
    // The 2026-12-01 retrieval is the pinned baseline. Later official rows may
    // be appended; nothing through this date may move or change.
    const baselineEnd = "2026-11-30";
    const baselineRows = 9234;
    const baselineIndex = dataset.dates.indexOf(baselineEnd);
    expect(baselineIndex).toBe(baselineRows - 1);
    const prefixDates = dataset.dates.slice(0, baselineIndex + 1);
    const prefixColumns = {} as Record<TreasuryTenorId, (number | null)[]>;
    for (const tenor of TREASURY_TENORS) {
      prefixColumns[tenor.id] = dataset.columns[tenor.id].slice(0, baselineIndex + 1);
    }
    expect(await sha256Hex(canonicalYieldTable(prefixDates, prefixColumns))).toBe(
      "54e6104dd191bf8ceb9a74af2a5be923b964150f77f10c96d3bf94fe2b3312e8",
    );
    expect(dataset.dates.length).toBeGreaterThanOrEqual(baselineRows);
    expect((dataset.dates.at(-1) ?? "") >= baselineEnd).toBe(true);
    const lastYear = Number((dataset.dates.at(-1) ?? baselineEnd).slice(0, 4));
    expect(dataset.source.files.map((file) => file.year)).toEqual(
      Array.from({ length: lastYear - 1990 + 1 }, (_, index) => 1990 + index),
    );
    expect(dataset.source.retrievedOn >= "2026-12-01").toBe(true);

    for (const print of OFFICIAL_PRINTS) {
      expect(yieldOn(dataset, print.date, print.tenor), `${print.date} ${print.tenor}`).toBe(
        print.yieldPct,
      );
    }

    expect(text).toContain(
      '["1990-01-02",null,null,null,7.83,null,7.89,7.81,7.87,7.90,7.87,7.98,7.94,null,8.00]',
    );

    const absent = [
      "1990-01-01",
      "2002-02-18",
      "2021-12-04",
      "2021-12-05",
      "2024-12-25",
      "2025-01-20",
      "2025-02-17",
      "2025-06-19",
      "2025-11-27",
      "2025-12-25",
      "2026-01-01",
      "2026-11-26",
    ];
    for (const date of absent) {
      expect(dataset.dates).not.toContain(date);
    }
    expect(dataset.dates).toContain("2021-12-03");
    expect(dataset.dates).toContain("2021-12-06");
    expect(methodologyFor("2021-12-03")).toBe("quasi-cubic-hermite");
    expect(observedSnapshot(dataset, "2021-12-06").regimeId).toBe("monotone-convex");

    const gapStart = dataset.dates.indexOf("2002-02-19");
    const gapEnd = dataset.dates.indexOf("2006-02-08");
    expect(gapStart).toBeGreaterThan(0);
    expect(gapEnd).toBeGreaterThan(gapStart);
    for (let index = gapStart; index <= gapEnd; index += 1) {
      const date = dataset.dates[index];
      expect(date).toBeDefined();
      expect(dataset.columns["30Y"][index]).toBeNull();
    }
    expect(dataset.columns["30Y"][dataset.dates.indexOf("2002-02-15")]).toBe(5.37);
    expect(dataset.columns["30Y"][dataset.dates.indexOf("2006-02-09")]).toBe(4.51);

    for (const date of dataset.dates) {
      expect(isWeekendIso(date)).toBe(false);
      if (date < "1993-10-01") expect(yieldOn(dataset, date, "20Y")).toBeNull();
      if (date < "2001-07-31") expect(yieldOn(dataset, date, "1M")).toBeNull();
      if (date < "2018-10-16") expect(yieldOn(dataset, date, "2M")).toBeNull();
      if (date < "2022-10-19") expect(yieldOn(dataset, date, "4M")).toBeNull();
      if (date < "2025-02-18") expect(yieldOn(dataset, date, "1.5M")).toBeNull();
    }

    const opening = observedSnapshot(dataset, "1990-01-02");
    expect(opening.observations.map((observation) => observation.maturityMonths)).not.toContain(
      240,
    );
    expect(opening.observations.every((observation) => observation.sourceType === "observed")).toBe(
      true,
    );
    expect(
      opening.observations.find((observation) => observation.maturityMonths === 3)?.yieldPct,
    ).toBe(7.83);
  });

  it("serializes back to the same bytes", async () => {
    const dataset = await loadTreasuryParYieldDataset(text);
    expect(serializeTreasuryParYieldDataset(dataset)).toBe(text);
  });
});
