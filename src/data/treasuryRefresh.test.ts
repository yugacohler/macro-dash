import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import {
  TREASURY_REFRESH_TIME_ZONE,
  isoDateInTimeZone,
  mergeTreasuryRefresh,
  treasuryRefreshYears,
  type TreasuryRefreshSource,
} from "./treasuryRefresh.ts";
import {
  buildTreasuryParYieldDataset,
  loadTreasuryParYieldDataset,
  serializeTreasuryParYieldDataset,
  sha256Hex,
  treasuryYearCsvUrl,
  yieldOn,
  type TreasuryParYieldDataset,
  type TreasuryYearSource,
} from "./treasuryParYield.ts";

const fixtureDir = join(dirname(fileURLToPath(import.meta.url)), "fixtures/treasury");
const snapshotPath = join(
  dirname(fileURLToPath(import.meta.url)),
  "../../public/data/treasury-par-yields-daily.json",
);

const CURRENT_HEADER =
  'Date,"1 Mo","1.5 Month","2 Mo","3 Mo","4 Mo","6 Mo","1 Yr","2 Yr","3 Yr","5 Yr","7 Yr","10 Yr","20 Yr","30 Yr"';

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

async function excerpt(years: readonly number[]): Promise<TreasuryParYieldDataset> {
  const sources = await Promise.all(
    years.map(async (year) => sourceFromCsv(year, fixtureCsv(year))),
  );
  return buildTreasuryParYieldDataset(sources, {
    retrievedOn: "2026-12-01",
    history: "excerpt",
  });
}

function prependRow(csv: string, row: string): string {
  const [header, ...rest] = csv.replace(/\s*$/, "").split("\n");
  if (!header) throw new Error("fixture is missing a header");
  return `${header}\n${row}\n${rest.join("\n")}\n`;
}

function refreshSource(year: number, csv: string): TreasuryRefreshSource {
  return { year, csv };
}

const NEW_DAY =
  "02/19/2025,4.40,Not published,4.39,4.35,4.36,4.33,4.25,4.30,4.34,4.41,4.49,4.56,4.84,4.78";
const NEXT_DAY = "02/20/2025,4.41,4.42,4.40,4.36,4.37,4.34,4.26,4.31,4.35,4.42,4.50,4.57,4.85,4.79";

describe("Treasury refresh calendar", () => {
  it("reads the New York business date on either side of midnight", () => {
    expect(TREASURY_REFRESH_TIME_ZONE).toBe("America/New_York");
    expect(isoDateInTimeZone(new Date("2026-12-05T03:30:00Z"), "America/New_York")).toBe(
      "2026-12-04",
    );
    expect(isoDateInTimeZone(new Date("2026-12-05T05:30:00Z"), "America/New_York")).toBe(
      "2026-12-05",
    );
    expect(isoDateInTimeZone(new Date("2026-07-05T03:30:00Z"), "America/New_York")).toBe(
      "2026-07-04",
    );
  });

  it("selects only the open year and later years", () => {
    expect(treasuryRefreshYears("2026-11-30", "2026-12-05")).toEqual([2026]);
    expect(treasuryRefreshYears("2026-12-31", "2027-01-04")).toEqual([2026, 2027]);
    expect(treasuryRefreshYears("2026-12-04", "2026-12-04")).toEqual([2026]);
    expect(() => treasuryRefreshYears("2026-12-05", "2026-12-04")).toThrow(/before stored history/);
  });
});

describe("Treasury refresh merge", () => {
  it("appends a newest-first business day and keeps Not published as null", async () => {
    const stored = await excerpt([2025]);
    const datesBefore = [...stored.dates];
    const tenYearBefore = [...stored.columns["10Y"]];
    const csv = prependRow(fixtureCsv(2025), NEW_DAY);

    const merged = await mergeTreasuryRefresh(stored, [refreshSource(2025, csv)], {
      retrievedOn: "2026-12-05",
    });

    expect(stored.dates).toEqual(datesBefore);
    expect([...stored.columns["10Y"]]).toEqual(tenYearBefore);
    expect(merged.changed).toBe(true);
    expect(merged.appended).toEqual(["2025-02-19"]);
    expect(merged.dataset.dates).toEqual(["2025-02-14", "2025-02-18", "2025-02-19"]);
    expect(yieldOn(merged.dataset, "2025-02-18", "1.5M")).toBe(4.41);
    expect(yieldOn(merged.dataset, "2025-02-19", "1.5M")).toBeNull();
    expect(yieldOn(merged.dataset, "2025-02-19", "10Y")).toBe(4.56);
    expect(yieldOn(merged.dataset, "2025-02-14", "10Y")).toBe(4.47);
    expect(merged.dataset.source.retrievedOn).toBe("2026-12-05");
    expect(merged.dataset.source.files[0]?.rowCount).toBe(3);
    expect(merged.dataset.source.files[0]?.sha256).toBe(await sha256Hex(csv));
    expect(merged.dataset.history).toBe("excerpt");

    const loaded = await loadTreasuryParYieldDataset(
      serializeTreasuryParYieldDataset(merged.dataset),
    );
    expect(yieldOn(loaded, "2025-02-19", "1M")).toBe(4.4);
    expect(loaded.contentSha256).toBe(merged.dataset.contentSha256);
  });

  it("sorts several new dates and leaves a second identical merge unchanged", async () => {
    const stored = await excerpt([2025]);
    const csv = prependRow(prependRow(fixtureCsv(2025), NEXT_DAY), NEW_DAY);
    const once = await mergeTreasuryRefresh(stored, [refreshSource(2025, csv)], {
      retrievedOn: "2026-12-05",
    });
    expect(once.appended).toEqual(["2025-02-19", "2025-02-20"]);
    expect(once.dataset.methodologyRegimes.at(-1)?.end).toBe("2025-02-20");

    const twice = await mergeTreasuryRefresh(once.dataset, [refreshSource(2025, csv)], {
      retrievedOn: "2026-12-06",
    });
    expect(twice.changed).toBe(false);
    expect(twice.appended).toEqual([]);
    expect(twice.dataset).toBe(once.dataset);
    expect(twice.dataset.source.retrievedOn).toBe("2026-12-05");
    expect(serializeTreasuryParYieldDataset(twice.dataset)).toBe(
      serializeTreasuryParYieldDataset(once.dataset),
    );
  });

  it("does not rewrite a closed year when the open year gains a row", async () => {
    const stored = await excerpt([2022, 2025]);
    const closed = stored.source.files.find((file) => file.year === 2022);
    const csv = prependRow(fixtureCsv(2025), NEW_DAY);
    const merged = await mergeTreasuryRefresh(stored, [refreshSource(2025, csv)], {
      retrievedOn: "2026-12-05",
    });
    expect(merged.dataset.source.files.find((file) => file.year === 2022)).toEqual(closed);
    expect(yieldOn(merged.dataset, "2022-10-19", "4M")).toBe(4.32);
    expect(yieldOn(merged.dataset, "2022-10-18", "4M")).toBeNull();
    expect(merged.dataset.dates[0]).toBe("2022-10-18");
  });

  it("adds a later year without inventing the days in between", async () => {
    const stored = await excerpt([2025]);
    const csv2026 = `${CURRENT_HEADER}\n01/02/2026,4.10,4.11,4.12,4.13,4.14,4.15,4.16,4.17,4.18,4.19,4.20,4.21,4.22,4.23\n`;
    const merged = await mergeTreasuryRefresh(
      stored,
      [refreshSource(2025, fixtureCsv(2025)), refreshSource(2026, csv2026)],
      { retrievedOn: "2026-12-05" },
    );
    expect(merged.appended).toEqual(["2026-01-02"]);
    expect(merged.dataset.dates).toEqual(["2025-02-14", "2025-02-18", "2026-01-02"]);
    expect(merged.dataset.source.files.map((file) => file.year)).toEqual([2025, 2026]);
    expect(merged.dataset.source.files[1]?.rowCount).toBe(1);
    expect(yieldOn(merged.dataset, "2026-01-02", "30Y")).toBe(4.23);
  });

  it("ignores an empty later year and keeps the retrieval date", async () => {
    const stored = await excerpt([2025]);
    const merged = await mergeTreasuryRefresh(
      stored,
      [refreshSource(2025, fixtureCsv(2025)), refreshSource(2026, `${CURRENT_HEADER}\n`)],
      { retrievedOn: "2026-12-05" },
    );
    expect(merged.changed).toBe(false);
    expect(merged.dataset.source.retrievedOn).toBe("2026-12-01");
    expect(merged.dataset.source.files.map((file) => file.year)).toEqual([2025]);
  });

  it("updates the file hash when the CSV bytes change and the yields do not", async () => {
    const stored = await excerpt([2025]);
    const [header, ...rows] = fixtureCsv(2025).replace(/\s*$/, "").split("\n");
    const reordered = `${header ?? ""}\n${[...rows].reverse().join("\n")}\n`;
    const merged = await mergeTreasuryRefresh(stored, [refreshSource(2025, reordered)], {
      retrievedOn: "2026-12-05",
    });
    expect(merged.appended).toEqual([]);
    expect(merged.changed).toBe(true);
    expect(merged.dataset.contentSha256).toBe(stored.contentSha256);
    expect(merged.dataset.source.files[0]?.sha256).not.toBe(stored.source.files[0]?.sha256);
    expect(merged.dataset.source.retrievedOn).toBe("2026-12-05");
    expect(yieldOn(merged.dataset, "2025-02-18", "1.5M")).toBe(4.41);
  });

  it("rejects a revised print, a dropped date, and a backfill", async () => {
    const stored = await excerpt([2025]);
    const datesBefore = [...stored.dates];
    const hashBefore = stored.contentSha256;

    const revised = fixtureCsv(2025).replace("02/18/2025,4.38,4.41,", "02/18/2025,4.38,4.42,");
    await expect(
      mergeTreasuryRefresh(stored, [refreshSource(2025, revised)], { retrievedOn: "2026-12-05" }),
    ).rejects.toThrow(
      /2025-02-18 1\.5M changed from 4\.41 to 4\.42\. Refusing to rewrite stored history/,
    );

    await expect(
      mergeTreasuryRefresh(stored, [refreshSource(2025, `${CURRENT_HEADER}\n${NEW_DAY}\n`)], {
        retrievedOn: "2026-12-05",
      }),
    ).rejects.toThrow(/missing stored date 2025-02-14\. Refusing to truncate history/);

    const backfill = prependRow(
      fixtureCsv(2025),
      "02/17/2025,4.39,4.40,4.38,4.34,4.35,4.32,4.24,4.28,4.32,4.39,4.47,4.54,4.82,4.76",
    );
    await expect(
      mergeTreasuryRefresh(stored, [refreshSource(2025, backfill)], { retrievedOn: "2026-12-05" }),
    ).rejects.toThrow(/2025-02-17, which is before the stored end 2025-02-18.*Refusing to insert/);

    expect(stored.dates).toEqual(datesBefore);
    expect(stored.contentSha256).toBe(hashBefore);
  });

  it("rejects duplicate, weekend, out-of-range, unknown, and malformed rows", async () => {
    const stored = await excerpt([2025]);
    const duplicate = prependRow(prependRow(fixtureCsv(2025), NEW_DAY), NEW_DAY);
    await expect(
      mergeTreasuryRefresh(stored, [refreshSource(2025, duplicate)], { retrievedOn: "2026-12-05" }),
    ).rejects.toThrow(/Duplicate Treasury observation date: 2025-02-19/);

    const weekend = prependRow(
      fixtureCsv(2025),
      "02/22/2025,4.40,4.41,4.39,4.35,4.36,4.33,4.25,4.30,4.34,4.41,4.49,4.56,4.84,4.78",
    );
    await expect(
      mergeTreasuryRefresh(stored, [refreshSource(2025, weekend)], { retrievedOn: "2026-12-05" }),
    ).rejects.toThrow(/weekend/);

    const extreme = prependRow(fixtureCsv(2025), NEW_DAY.replace("4.40", "30.01"));
    await expect(
      mergeTreasuryRefresh(stored, [refreshSource(2025, extreme)], { retrievedOn: "2026-12-05" }),
    ).rejects.toThrow(/outside 0–30%/);

    const negative = prependRow(fixtureCsv(2025), NEW_DAY.replace("4.40", "-0.01"));
    await expect(
      mergeTreasuryRefresh(stored, [refreshSource(2025, negative)], { retrievedOn: "2026-12-05" }),
    ).rejects.toThrow(/outside 0–30%/);

    const unknown = fixtureCsv(2025).replace('"1.5 Month"', '"9 Yr"');
    await expect(
      mergeTreasuryRefresh(stored, [refreshSource(2025, unknown)], { retrievedOn: "2026-12-05" }),
    ).rejects.toThrow(/Unrecognized Treasury tenor header/);

    const quoted = `${fixtureCsv(2025).replace(/\s*$/, "")}\n"02/19/2025,4.40\n`;
    await expect(
      mergeTreasuryRefresh(stored, [refreshSource(2025, quoted)], { retrievedOn: "2026-12-05" }),
    ).rejects.toThrow(/unterminated quote/);

    await expect(
      mergeTreasuryRefresh(stored, [refreshSource(2025, fixtureCsv(2025))], {
        retrievedOn: "2026-02-31",
      }),
    ).rejects.toThrow(/Invalid calendar date/);
  });

  it("rejects a refresh that skips the open year, leaves a gap, or empties it", async () => {
    const stored = await excerpt([2025]);
    const csv2026 = `${CURRENT_HEADER}\n01/02/2026,4.10,4.11,4.12,4.13,4.14,4.15,4.16,4.17,4.18,4.19,4.20,4.21,4.22,4.23\n`;
    await expect(
      mergeTreasuryRefresh(stored, [refreshSource(2026, csv2026)], { retrievedOn: "2026-12-05" }),
    ).rejects.toThrow(/must start at the open year 2025/);

    await expect(
      mergeTreasuryRefresh(
        stored,
        [
          refreshSource(2025, fixtureCsv(2025)),
          refreshSource(2027, csv2026.replaceAll("2026", "2027")),
        ],
        { retrievedOn: "2027-01-04" },
      ),
    ).rejects.toThrow(/must be contiguous/);

    await expect(
      mergeTreasuryRefresh(stored, [refreshSource(2025, `${CURRENT_HEADER}\n`)], {
        retrievedOn: "2026-12-05",
      }),
    ).rejects.toThrow(/2025 has no rows\. Refusing to truncate history/);

    await expect(
      mergeTreasuryRefresh(
        stored,
        [refreshSource(2025, fixtureCsv(2025)), refreshSource(2025, fixtureCsv(2025))],
        { retrievedOn: "2026-12-05" },
      ),
    ).rejects.toThrow(/Duplicate Treasury year: 2025/);
  });
});

describe("committed Treasury history", () => {
  it("refuses a one-row replacement of the open year", async () => {
    const dataset = await loadTreasuryParYieldDataset(readFileSync(snapshotPath, "utf8"));
    const last = dataset.dates[dataset.dates.length - 1];
    if (!last) throw new Error("committed snapshot has no dates");
    const year = last.slice(0, 4);
    const before = dataset.dates.length;
    const hash = dataset.contentSha256;
    const bogus = `${CURRENT_HEADER}\n01/15/${year},30.00,30.00,30.00,30.00,30.00,30.00,30.00,30.00,30.00,30.00,30.00,30.00,30.00,30.00\n`;

    await expect(
      mergeTreasuryRefresh(dataset, [refreshSource(Number(year), bogus)], { retrievedOn: last }),
    ).rejects.toThrow(/Refusing to truncate history|Refusing to rewrite stored history/);

    expect(dataset.dates.length).toBe(before);
    expect(dataset.dates[dataset.dates.length - 1]).toBe(last);
    expect(dataset.contentSha256).toBe(hash);
  });
});
