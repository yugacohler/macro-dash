import type { YieldCurveSnapshot, YieldDatasetIdentity } from "./types.ts";

/**
 * Official U.S. Treasury daily par yields.
 *
 * Every number in a dataset built by this module is parsed from a Treasury CSV.
 * A null cell means Treasury did not print that tenor on that date. Nothing in
 * here zero-fills a blank, invents a tenor before its first print, or bridges
 * the 2002–2006 30-year gap.
 *
 * The synthetic prototypes keep using `YieldCurveDataset` snapshots, where every
 * `yieldPct` is a number. This type extends the same identity (provenance, units,
 * tenor grid) and adds an explicit null for a missing print. The view adapter
 * omits those nulls instead of zero-filling them.
 */

export const TREASURY_DATASET_ID = "us-treasury-par-yields-daily-v1";

export const TREASURY_DATASET_NAME = "U.S. Treasury daily par yields";

export const TREASURY_PROVENANCE =
  "U.S. Department of the Treasury — Daily Treasury Par Yield Curve Rates (public domain, 17 U.S.C. § 105). " +
  "Each number is the official par yield printed in that year's Treasury CSV, in percent per annum. " +
  "Null means the tenor was not published that day: it was not yet introduced, it was discontinued, or the cell was blank. " +
  "No tenor is zero-filled or interpolated. " +
  "Prints before 2021-12-06 use the quasi-cubic Hermite spline; prints on and after 2021-12-06 use the monotone convex method. Both regimes remain official.";

export const TREASURY_ROW_LAYOUT =
  "rows are [YYYY-MM-DD, ...tenorOrder]. Numbers are percent per annum, printed to the official two decimals. null is an unpublished tenor and is never a zero or an interpolation.";

/** Yearly CSV documented for the Daily Treasury Par Yield Curve Rates series. */
export const TREASURY_CSV_URL_TEMPLATE =
  "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv/<YEAR>/all?type=daily_treasury_yield_curve&field_tdr_date_value=<YEAR>&page&_format=csv";

export const STRUCTURAL_FACTS = {
  seriesStart: "1990-01-02",
  twentyYearIntroduced: "1993-10-01",
  oneMonthIntroduced: "2001-07-31",
  /** Last date with a published 30-year par yield before the discontinuation. */
  thirtyYearLastBeforeGap: "2002-02-15",
  /** First date the 30-year par yield is published again. */
  thirtyYearResumed: "2006-02-09",
  twoMonthIntroduced: "2018-10-16",
  fourMonthIntroduced: "2022-10-19",
  oneAndHalfMonthIntroduced: "2025-02-18",
  /** First date of the monotone convex par curve. Earlier prints stay on the Hermite spline. */
  monotoneConvexSwitch: "2021-12-06",
} as const;

export type TreasuryStructuralFacts = { [Key in keyof typeof STRUCTURAL_FACTS]: string };

export type TreasuryTenorId =
  | "1M"
  | "1.5M"
  | "2M"
  | "3M"
  | "4M"
  | "6M"
  | "1Y"
  | "2Y"
  | "3Y"
  | "5Y"
  | "7Y"
  | "10Y"
  | "20Y"
  | "30Y";

export type TreasuryMethodologyId = "quasi-cubic-hermite" | "monotone-convex";

export interface TreasuryTenor {
  id: TreasuryTenorId;
  /** 1.5 is the 6-week bill's constant-maturity point. */
  maturityMonths: number;
  /** First YYYY-MM-DD on which Treasury printed this tenor. */
  introduced: string;
  /** Header labels accepted from an official CSV, before normalization. */
  headers: readonly string[];
}

export const TREASURY_TENORS: readonly TreasuryTenor[] = [
  {
    id: "1M",
    maturityMonths: 1,
    introduced: STRUCTURAL_FACTS.oneMonthIntroduced,
    headers: ["1 Mo", "1 Month"],
  },
  {
    id: "1.5M",
    maturityMonths: 1.5,
    introduced: STRUCTURAL_FACTS.oneAndHalfMonthIntroduced,
    headers: ["1.5 Mo", "1.5 Month"],
  },
  {
    id: "2M",
    maturityMonths: 2,
    introduced: STRUCTURAL_FACTS.twoMonthIntroduced,
    headers: ["2 Mo", "2 Month"],
  },
  {
    id: "3M",
    maturityMonths: 3,
    introduced: STRUCTURAL_FACTS.seriesStart,
    headers: ["3 Mo", "3 Month"],
  },
  {
    id: "4M",
    maturityMonths: 4,
    introduced: STRUCTURAL_FACTS.fourMonthIntroduced,
    headers: ["4 Mo", "4 Month"],
  },
  {
    id: "6M",
    maturityMonths: 6,
    introduced: STRUCTURAL_FACTS.seriesStart,
    headers: ["6 Mo", "6 Month"],
  },
  {
    id: "1Y",
    maturityMonths: 12,
    introduced: STRUCTURAL_FACTS.seriesStart,
    headers: ["1 Yr", "1 Year"],
  },
  {
    id: "2Y",
    maturityMonths: 24,
    introduced: STRUCTURAL_FACTS.seriesStart,
    headers: ["2 Yr", "2 Year"],
  },
  {
    id: "3Y",
    maturityMonths: 36,
    introduced: STRUCTURAL_FACTS.seriesStart,
    headers: ["3 Yr", "3 Year"],
  },
  {
    id: "5Y",
    maturityMonths: 60,
    introduced: STRUCTURAL_FACTS.seriesStart,
    headers: ["5 Yr", "5 Year"],
  },
  {
    id: "7Y",
    maturityMonths: 84,
    introduced: STRUCTURAL_FACTS.seriesStart,
    headers: ["7 Yr", "7 Year"],
  },
  {
    id: "10Y",
    maturityMonths: 120,
    introduced: STRUCTURAL_FACTS.seriesStart,
    headers: ["10 Yr", "10 Year"],
  },
  {
    id: "20Y",
    maturityMonths: 240,
    introduced: STRUCTURAL_FACTS.twentyYearIntroduced,
    headers: ["20 Yr", "20 Year"],
  },
  {
    id: "30Y",
    maturityMonths: 360,
    introduced: STRUCTURAL_FACTS.seriesStart,
    headers: ["30 Yr", "30 Year"],
  },
];

export interface TreasuryMethodologyRegime {
  id: TreasuryMethodologyId;
  label: string;
  /** Inclusive YYYY-MM-DD. */
  start: string;
  /** Inclusive YYYY-MM-DD. The last observation in this file, not a forecast. */
  end: string;
  summary: string;
}

export interface TreasurySourceFile {
  year: number;
  url: string;
  sha256: string;
  rowCount: number;
}

export interface TreasurySourceManifest {
  publisher: "U.S. Department of the Treasury";
  series: "Daily Treasury Par Yield Curve Rates";
  license: "U.S. government work, public domain, 17 U.S.C. § 105";
  urlTemplate: string;
  /** YYYY-MM-DD the yearly CSVs were retrieved. Not part of the yield identity. */
  retrievedOn: string;
  files: readonly TreasurySourceFile[];
}

export type TreasuryHistory = "full" | "excerpt";

export interface TreasuryParYieldDataset extends YieldDatasetIdentity {
  schemaVersion: 1;
  isSynthetic: false;
  history: TreasuryHistory;
  tenors: readonly TreasuryTenor[];
  methodologyRegimes: readonly TreasuryMethodologyRegime[];
  structuralFacts: TreasuryStructuralFacts;
  source: TreasurySourceManifest;
  /** SHA-256 of the canonical yield table. Excludes retrieval time. */
  contentSha256: string;
  dates: readonly string[];
  /** Column-major percent per annum, aligned with `dates`. Null is unpublished. */
  columns: Readonly<Record<TreasuryTenorId, readonly (number | null)[]>>;
}

/**
 * One official cell.
 * `missing` is an empty Treasury cell or a tenor the file did not yet carry.
 * It is never interpolated, and it is never written as zero.
 */
export interface OfficialYieldCell {
  date: string;
  maturityMonths: number;
  yieldPct: number | null;
  sourceType: "observed" | "missing";
}

export interface TreasuryYearSource {
  year: number;
  url: string;
  sha256: string;
  csv: string;
}

export interface ParsedTreasuryRow {
  date: string;
  /** Tenors present in that file. Absent columns are not keys. */
  values: ReadonlyMap<TreasuryTenorId, number | null>;
}

export interface ParsedTreasuryCsv {
  tenorIds: readonly TreasuryTenorId[];
  rows: readonly ParsedTreasuryRow[];
}

const YIELD_MIN = 0;
const YIELD_MAX = 30;
const SHA256_HEX = /^[a-f0-9]{64}$/;

const HEADER_TO_TENOR = new Map<string, TreasuryTenorId>();
for (const tenor of TREASURY_TENORS) {
  for (const header of tenor.headers) {
    const key = normalizeTreasuryHeader(header);
    if (HEADER_TO_TENOR.has(key)) {
      throw new Error(`Duplicate Treasury header: ${header}`);
    }
    HEADER_TO_TENOR.set(key, tenor.id);
  }
}

export function treasuryYearCsvUrl(year: number): string {
  if (!Number.isInteger(year) || year < 1990 || year > 2100) {
    throw new Error(`Treasury year out of range: ${year}`);
  }
  return TREASURY_CSV_URL_TEMPLATE.replaceAll("<YEAR>", String(year));
}

export function normalizeTreasuryHeader(header: string): string {
  return header.trim().toLowerCase().replace(/\s+/g, " ").replace(/\.$/, "");
}

export function treasuryTenorForHeader(header: string): TreasuryTenorId | undefined {
  return HEADER_TO_TENOR.get(normalizeTreasuryHeader(header));
}

export function methodologyFor(date: string): TreasuryMethodologyId {
  assertIsoDate(date);
  return date < STRUCTURAL_FACTS.monotoneConvexSwitch ? "quasi-cubic-hermite" : "monotone-convex";
}

/** True when the 30-year par yield was discontinued and the cell must stay null. */
export function isThirtyYearGap(date: string): boolean {
  return (
    date > STRUCTURAL_FACTS.thirtyYearLastBeforeGap && date < STRUCTURAL_FACTS.thirtyYearResumed
  );
}

export function isWeekendIso(date: string): boolean {
  const { utc } = assertIsoDate(date);
  const day = utc.getUTCDay();
  return day === 0 || day === 6;
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function parseCsv(text: string): string[][] {
  const source = text
    .replace(/^\uFEFF/, "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (char === undefined) continue;
    if (inQuotes) {
      if (char === '"') {
        if (source[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') {
      inQuotes = true;
      continue;
    }
    if (char === ",") {
      row.push(field);
      field = "";
      continue;
    }
    if (char === "\n") {
      row.push(field);
      field = "";
      if (row.some((cell) => cell.trim() !== "")) rows.push(row);
      row = [];
      continue;
    }
    field += char;
  }

  if (inQuotes) throw new Error("Treasury CSV has an unterminated quote");
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some((cell) => cell.trim() !== "")) rows.push(row);
  }
  return rows;
}

/**
 * Parse one official yearly CSV.
 * Dates are normalized to YYYY-MM-DD. Empty cells, N/A, and "Not published"
 * become null. A present numeric cell is kept even when it is 0.00. Unknown
 * headers and values that would have to be rounded are rejected.
 */
export function parseTreasuryCsv(
  csv: string,
  options?: { year?: number; allowEmpty?: boolean },
): ParsedTreasuryCsv {
  const table = parseCsv(csv);
  const header = table[0];
  if (!header || header.length < 2) {
    throw new Error("Treasury CSV is missing a header row");
  }
  const dateHeader = header[0];
  if (dateHeader === undefined || normalizeTreasuryHeader(dateHeader) !== "date") {
    throw new Error(`Treasury CSV must start with a Date column, found ${dateHeader ?? ""}`);
  }

  const tenorIds: TreasuryTenorId[] = [];
  for (let column = 1; column < header.length; column += 1) {
    const label = header[column] ?? "";
    const tenorId = treasuryTenorForHeader(label);
    if (!tenorId) {
      throw new Error(`Unrecognized Treasury tenor header: ${label}`);
    }
    if (tenorIds.includes(tenorId)) {
      throw new Error(`Duplicate Treasury tenor column: ${label}`);
    }
    tenorIds.push(tenorId);
  }

  const rows: ParsedTreasuryRow[] = [];
  const seen = new Set<string>();
  for (let line = 1; line < table.length; line += 1) {
    const cells = table[line];
    if (!cells) continue;
    if (cells.length !== header.length) {
      throw new Error(
        `Treasury CSV row ${line + 1} has ${cells.length} cells, header has ${header.length}`,
      );
    }
    const rawDate = cells[0] ?? "";
    const date = normalizeTreasuryDate(rawDate);
    if (options?.year !== undefined && !date.startsWith(`${options.year}-`)) {
      throw new Error(`Treasury row ${date} is outside ${options.year}`);
    }
    if (seen.has(date)) throw new Error(`Duplicate Treasury observation date: ${date}`);
    seen.add(date);

    const values = new Map<TreasuryTenorId, number | null>();
    for (let column = 1; column < cells.length; column += 1) {
      const tenorId = tenorIds[column - 1];
      if (!tenorId) throw new Error(`Missing tenor id at column ${column}`);
      values.set(tenorId, parseYieldCell(cells[column] ?? ""));
    }
    rows.push({ date, values });
  }

  if (rows.length === 0) {
    if (options?.allowEmpty) return { tenorIds, rows };
    throw new Error("Treasury CSV has no observation rows");
  }
  return { tenorIds, rows };
}

export async function buildTreasuryParYieldDataset(
  sources: readonly TreasuryYearSource[],
  options: { retrievedOn: string; history: TreasuryHistory },
): Promise<TreasuryParYieldDataset> {
  assertIsoDate(options.retrievedOn);
  if (sources.length === 0) throw new Error("No Treasury CSV sources");

  const ordered = [...sources].sort((left, right) => left.year - right.year);
  const years = new Set<number>();
  const byDate = new Map<string, Map<TreasuryTenorId, number | null>>();
  const files: TreasurySourceFile[] = [];

  for (const source of ordered) {
    if (years.has(source.year)) throw new Error(`Duplicate Treasury year: ${source.year}`);
    years.add(source.year);
    if (!SHA256_HEX.test(source.sha256)) {
      throw new Error(`Treasury ${source.year} sha256 is not 64 hex characters`);
    }
    if (source.url !== treasuryYearCsvUrl(source.year)) {
      throw new Error(`Treasury ${source.year} URL does not match the official yearly CSV`);
    }
    const parsed = parseTreasuryCsv(source.csv, { year: source.year });
    for (const row of parsed.rows) {
      if (byDate.has(row.date)) throw new Error(`Duplicate Treasury observation date: ${row.date}`);
      byDate.set(row.date, new Map(row.values));
    }
    files.push({
      year: source.year,
      url: source.url,
      sha256: source.sha256,
      rowCount: parsed.rows.length,
    });
  }

  const dates = [...byDate.keys()].sort();
  const columns = emptyColumns();
  for (const date of dates) {
    const values = byDate.get(date);
    if (!values) throw new Error(`Missing merged row for ${date}`);
    for (const tenor of TREASURY_TENORS) {
      const printed = values.get(tenor.id);
      columns[tenor.id].push(printed === undefined ? null : printed);
    }
  }

  const dataset = await assembleDataset({
    history: options.history,
    retrievedOn: options.retrievedOn,
    files,
    dates,
    columns,
  });
  assertTreasuryIntegrity(dataset);
  return dataset;
}

/** Assemble an already-merged yield table and run the same integrity checks as a CSV build. */
export async function buildTreasuryDatasetFromColumns(input: {
  history: TreasuryHistory;
  retrievedOn: string;
  files: readonly TreasurySourceFile[];
  dates: readonly string[];
  columns: Readonly<Record<TreasuryTenorId, readonly (number | null)[]>>;
}): Promise<TreasuryParYieldDataset> {
  const dataset = await assembleDataset(input);
  assertTreasuryIntegrity(dataset);
  return dataset;
}

export function cellsOn(
  dataset: TreasuryParYieldDataset,
  date: string,
): readonly OfficialYieldCell[] {
  const index = dateIndex(dataset.dates, date);
  return TREASURY_TENORS.map((tenor) => {
    const value = dataset.columns[tenor.id][index];
    if (value === undefined) throw new Error(`Missing ${tenor.id} cell on ${date}`);
    return {
      date,
      maturityMonths: tenor.maturityMonths,
      yieldPct: value,
      sourceType: value === null ? "missing" : "observed",
    };
  });
}

export function yieldOn(
  dataset: TreasuryParYieldDataset,
  date: string,
  tenorId: TreasuryTenorId,
): number | null {
  const index = dateIndex(dataset.dates, date);
  const value = dataset.columns[tenorId][index];
  if (value === undefined) throw new Error(`Missing ${tenorId} cell on ${date}`);
  return value;
}

/**
 * Published knots only, in the synthetic snapshot shape.
 * Tenors that are null that day are omitted. They are not filled with zero
 * and they are not interpolated. Callers that need the blanks use {@link cellsOn}.
 */
export function observedSnapshot(
  dataset: TreasuryParYieldDataset,
  date: string,
): YieldCurveSnapshot {
  const observations = cellsOn(dataset, date).flatMap((cell) => {
    if (cell.yieldPct === null) return [];
    return [
      {
        date,
        maturityMonths: cell.maturityMonths,
        yieldPct: cell.yieldPct,
        sourceType: "observed" as const,
      },
    ];
  });
  return {
    date,
    regimeId: methodologyFor(date),
    observations,
  };
}

export function canonicalYieldTable(
  dates: readonly string[],
  columns: Readonly<Record<TreasuryTenorId, readonly (number | null)[]>>,
): string {
  const lines = [TREASURY_TENORS.map((tenor) => tenor.id).join(",")];
  dates.forEach((date, index) => {
    const cells = TREASURY_TENORS.map((tenor) => {
      const value = columns[tenor.id][index];
      if (value === undefined) throw new Error(`Missing ${tenor.id} on ${date}`);
      return value === null ? "" : value.toFixed(2);
    });
    lines.push([date, ...cells].join(","));
  });
  return `${lines.join("\n")}\n`;
}

export function serializeTreasuryParYieldDataset(dataset: TreasuryParYieldDataset): string {
  const header = {
    schemaVersion: dataset.schemaVersion,
    id: dataset.id,
    name: dataset.name,
    provenance: dataset.provenance,
    units: dataset.units,
    isSynthetic: dataset.isSynthetic,
    history: dataset.history,
    layout: TREASURY_ROW_LAYOUT,
    maturityMonths: [...dataset.maturityMonths],
    tenors: dataset.tenors.map((tenor) => ({
      id: tenor.id,
      maturityMonths: tenor.maturityMonths,
      introduced: tenor.introduced,
      headers: [...tenor.headers],
    })),
    methodologyRegimes: dataset.methodologyRegimes.map((regime) => ({
      id: regime.id,
      label: regime.label,
      start: regime.start,
      end: regime.end,
      summary: regime.summary,
    })),
    structuralFacts: { ...dataset.structuralFacts },
    source: {
      publisher: dataset.source.publisher,
      series: dataset.source.series,
      license: dataset.source.license,
      urlTemplate: dataset.source.urlTemplate,
      retrievedOn: dataset.source.retrievedOn,
      files: dataset.source.files.map((file) => ({
        year: file.year,
        url: file.url,
        sha256: file.sha256,
        rowCount: file.rowCount,
      })),
    },
    contentSha256: dataset.contentSha256,
    tenorOrder: TREASURY_TENORS.map((tenor) => tenor.id),
  };
  const body = JSON.stringify(header, null, 2).replace(/\n\}$/, "");
  const rows = dataset.dates.map((date, index) => {
    const cells = TREASURY_TENORS.map((tenor) => {
      const value = dataset.columns[tenor.id][index];
      if (value === undefined) throw new Error(`Missing ${tenor.id} on ${date}`);
      return value === null ? "null" : value.toFixed(2);
    });
    return `    ["${date}",${cells.join(",")}]`;
  });
  return `${body},\n  "rows": [\n${rows.join(",\n")}\n  ]\n}\n`;
}

export async function loadTreasuryParYieldDataset(text: string): Promise<TreasuryParYieldDataset> {
  const parsed: unknown = JSON.parse(text);
  const record = asRecord(parsed, "Treasury dataset");
  const history = readHistory(record.history);
  const sourceRecord = asRecord(record.source, "source");
  const retrievedOn = readIso(sourceRecord.retrievedOn, "retrievedOn");
  const files = readSourceFiles(record.source);
  const dates: string[] = [];
  const columns = emptyColumns();
  const rows = readRows(record.rows);
  for (const row of rows) {
    const date = row[0];
    if (typeof date !== "string") throw new Error("Treasury row is missing its date");
    assertIsoDate(date);
    dates.push(date);
    TREASURY_TENORS.forEach((tenor, tenorIndex) => {
      const cell = row[tenorIndex + 1];
      columns[tenor.id].push(readYield(cell, `${date} ${tenor.id}`));
    });
  }

  const dataset = await assembleDataset({ history, retrievedOn, files, dates, columns });
  assertTreasuryIntegrity(dataset);

  if (readString(record.id, "id") !== dataset.id) {
    throw new Error("Treasury dataset id does not match the loader contract");
  }
  if (readString(record.name, "name") !== dataset.name) {
    throw new Error("Treasury dataset name does not match the loader contract");
  }
  if (
    record.schemaVersion !== 1 ||
    record.isSynthetic !== false ||
    record.units !== dataset.units
  ) {
    throw new Error("Treasury dataset identity fields do not match the loader contract");
  }
  if (record.history !== dataset.history) {
    throw new Error("Treasury history flag does not match the parsed file");
  }
  if (readString(record.provenance, "provenance") !== dataset.provenance) {
    throw new Error("Treasury provenance does not match the loader contract");
  }
  if (readString(record.contentSha256, "contentSha256") !== dataset.contentSha256) {
    throw new Error("Treasury content hash does not match the parsed yields");
  }
  if (readString(record.layout, "layout") !== TREASURY_ROW_LAYOUT) {
    throw new Error("Treasury layout note does not match the loader contract");
  }
  assertDeepEqual(record.structuralFacts, dataset.structuralFacts, "structuralFacts");
  assertDeepEqual(record.tenors, dataset.tenors, "tenors");
  assertDeepEqual(record.methodologyRegimes, dataset.methodologyRegimes, "methodologyRegimes");
  assertDeepEqual(record.source, dataset.source, "source");
  assertDeepEqual(
    record.tenorOrder,
    TREASURY_TENORS.map((tenor) => tenor.id),
    "tenorOrder",
  );
  assertDeepEqual(
    record.maturityMonths,
    TREASURY_TENORS.map((tenor) => tenor.maturityMonths),
    "maturityMonths",
  );
  return dataset;
}

export function assertTreasuryIntegrity(dataset: TreasuryParYieldDataset): void {
  if (dataset.schemaVersion !== 1) throw new Error("Unsupported Treasury dataset schema");
  if (dataset.isSynthetic !== false)
    throw new Error("Official Treasury dataset must not be synthetic");
  if (dataset.units !== "percent_per_annum") {
    throw new Error("Treasury yields must be percent per annum");
  }
  if (dataset.id !== TREASURY_DATASET_ID || dataset.name !== TREASURY_DATASET_NAME) {
    throw new Error("Treasury dataset identity does not match the loader contract");
  }
  if (dataset.provenance !== TREASURY_PROVENANCE) {
    throw new Error("Treasury provenance does not match the loader contract");
  }
  if (!dataset.provenance.includes("U.S. Department of the Treasury")) {
    throw new Error("Treasury provenance is missing its source");
  }
  if (!dataset.provenance.includes("17 U.S.C. § 105")) {
    throw new Error("Treasury provenance is missing the public-domain citation");
  }
  assertDeepEqual(dataset.structuralFacts, STRUCTURAL_FACTS, "structuralFacts");
  assertDeepEqual(
    dataset.maturityMonths,
    TREASURY_TENORS.map((tenor) => tenor.maturityMonths),
    "maturityMonths",
  );
  if (dataset.tenors.length !== TREASURY_TENORS.length) {
    throw new Error("Treasury tenor table does not match the loader contract");
  }
  dataset.tenors.forEach((tenor, index) => {
    const expected = TREASURY_TENORS[index];
    if (!expected || tenor.id !== expected.id || tenor.introduced !== expected.introduced) {
      throw new Error(`Treasury tenor ${tenor.id} does not match the loader contract`);
    }
  });

  if (dataset.dates.length === 0) throw new Error("Treasury dataset has no dates");
  let previous = "";
  for (const date of dataset.dates) {
    assertIsoDate(date);
    if (isWeekendIso(date)) throw new Error(`Treasury dataset contains a weekend: ${date}`);
    if (previous && date <= previous) {
      throw new Error(`Treasury dates are not strictly increasing at ${date}`);
    }
    previous = date;
  }

  for (const tenor of TREASURY_TENORS) {
    const column = dataset.columns[tenor.id];
    if (column.length !== dataset.dates.length) {
      throw new Error(`${tenor.id} column length does not match the date list`);
    }
    column.forEach((value, index) => {
      const date = dataset.dates[index];
      if (date === undefined) throw new Error(`Missing date at row ${index}`);
      if (value === null) return;
      if (!Number.isFinite(value) || Number(value.toFixed(2)) !== value) {
        throw new Error(`${tenor.id} on ${date} is not an exact two-decimal yield`);
      }
      if (value < YIELD_MIN || value > YIELD_MAX) {
        throw new Error(`${tenor.id} on ${date} is outside ${YIELD_MIN}–${YIELD_MAX}%: ${value}`);
      }
    });
  }

  dataset.dates.forEach((date, index) => {
    for (const tenor of TREASURY_TENORS) {
      const value = dataset.columns[tenor.id][index];
      if (value === undefined) throw new Error(`Missing ${tenor.id} on ${date}`);
      if (date < tenor.introduced && value !== null) {
        throw new Error(`${tenor.id} is printed before its introduction on ${date}`);
      }
      if (date === tenor.introduced && value === null) {
        throw new Error(`${tenor.id} is missing on its introduction date ${date}`);
      }
      if (tenor.id === "30Y" && isThirtyYearGap(date) && value !== null) {
        throw new Error(`30-year yield is filled inside the discontinuation gap on ${date}`);
      }
      if (
        tenor.id === "30Y" &&
        (date === STRUCTURAL_FACTS.thirtyYearLastBeforeGap ||
          date === STRUCTURAL_FACTS.thirtyYearResumed) &&
        value === null
      ) {
        throw new Error(`30-year yield is missing on boundary date ${date}`);
      }
    }
  });

  const regimes = methodologyRegimesFor(dataset.dates);
  assertDeepEqual(dataset.methodologyRegimes, regimes, "methodologyRegimes");
  for (const date of dataset.dates) {
    const regime = regimes.find((candidate) => candidate.start <= date && date <= candidate.end);
    if (!regime) throw new Error(`No methodology regime covers ${date}`);
    if (regime.id !== methodologyFor(date)) {
      throw new Error(`Methodology regime disagrees with the switch date on ${date}`);
    }
  }

  assertSourceManifest(dataset);
  if (dataset.history === "full") assertFullHistory(dataset);
}

export function normalizeTreasuryDate(raw: string): string {
  const text = raw.trim();
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text);
  if (us) {
    return formatIsoDate(Number(us[3]), Number(us[1]), Number(us[2]));
  }
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (iso) {
    return formatIsoDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  }
  throw new Error(`Unrecognized Treasury date: ${raw}`);
}

function parseYieldCell(raw: string): number | null {
  const text = raw.trim();
  const missing = text.toLowerCase().replace(/\s+/g, " ");
  if (missing === "" || missing === "n/a" || missing === "null" || missing === "not published") {
    return null;
  }
  if (!/^-?\d+(\.\d+)?$/.test(text)) {
    throw new Error(`Unrecognized Treasury yield cell: ${raw}`);
  }
  const value = Number(text);
  if (!Number.isFinite(value) || Number(value.toFixed(2)) !== value) {
    throw new Error(`Refusing to round Treasury yield cell: ${raw}`);
  }
  if (value < YIELD_MIN || value > YIELD_MAX) {
    throw new Error(`Treasury yield outside ${YIELD_MIN}–${YIELD_MAX}%: ${raw}`);
  }
  return value;
}

function emptyColumns(): Record<TreasuryTenorId, (number | null)[]> {
  const columns = {} as Record<TreasuryTenorId, (number | null)[]>;
  for (const tenor of TREASURY_TENORS) columns[tenor.id] = [];
  return columns;
}

async function assembleDataset(input: {
  history: TreasuryHistory;
  retrievedOn: string;
  files: readonly TreasurySourceFile[];
  dates: readonly string[];
  columns: Readonly<Record<TreasuryTenorId, readonly (number | null)[]>>;
}): Promise<TreasuryParYieldDataset> {
  const contentSha256 = await sha256Hex(canonicalYieldTable(input.dates, input.columns));
  return {
    schemaVersion: 1,
    id: TREASURY_DATASET_ID,
    name: TREASURY_DATASET_NAME,
    provenance: TREASURY_PROVENANCE,
    units: "percent_per_annum",
    isSynthetic: false,
    history: input.history,
    maturityMonths: TREASURY_TENORS.map((tenor) => tenor.maturityMonths),
    tenors: TREASURY_TENORS,
    methodologyRegimes: methodologyRegimesFor(input.dates),
    structuralFacts: { ...STRUCTURAL_FACTS },
    source: {
      publisher: "U.S. Department of the Treasury",
      series: "Daily Treasury Par Yield Curve Rates",
      license: "U.S. government work, public domain, 17 U.S.C. § 105",
      urlTemplate: TREASURY_CSV_URL_TEMPLATE,
      retrievedOn: input.retrievedOn,
      files: input.files,
    },
    contentSha256,
    dates: input.dates,
    columns: input.columns,
  };
}

function methodologyRegimesFor(dates: readonly string[]): TreasuryMethodologyRegime[] {
  const before = dates.filter((date) => date < STRUCTURAL_FACTS.monotoneConvexSwitch);
  const after = dates.filter((date) => date >= STRUCTURAL_FACTS.monotoneConvexSwitch);
  const regimes: TreasuryMethodologyRegime[] = [];
  const firstBefore = before[0];
  const lastBefore = before[before.length - 1];
  if (firstBefore && lastBefore) {
    regimes.push({
      id: "quasi-cubic-hermite",
      label: "Quasi-cubic Hermite spline",
      start: firstBefore,
      end: lastBefore,
      summary:
        "Official par yields on trading days before 2021-12-06. Treasury fit them with a quasi-cubic Hermite spline that treated secondary-market yields as a par curve. Those prints remain official.",
    });
  }
  const firstAfter = after[0];
  const lastAfter = after[after.length - 1];
  if (firstAfter && lastAfter) {
    regimes.push({
      id: "monotone-convex",
      label: "Monotone convex",
      start: firstAfter,
      end: lastAfter,
      summary:
        "Official par yields on and after 2021-12-06. Treasury fits the monotone convex method to indicative bid-side quotations collected by the Federal Reserve Bank of New York at or near 3:30 p.m. Those prints are official, and they are a different method from the earlier spline.",
    });
  }
  return regimes;
}

function assertSourceManifest(dataset: TreasuryParYieldDataset): void {
  const { source } = dataset;
  if (source.publisher !== "U.S. Department of the Treasury") {
    throw new Error("Treasury source publisher is wrong");
  }
  if (source.series !== "Daily Treasury Par Yield Curve Rates") {
    throw new Error("Treasury source series is wrong");
  }
  if (!source.license.includes("17 U.S.C. § 105")) {
    throw new Error("Treasury source license is missing 17 U.S.C. § 105");
  }
  if (source.urlTemplate !== TREASURY_CSV_URL_TEMPLATE) {
    throw new Error("Treasury URL template does not match the official yearly CSV");
  }
  assertIsoDate(source.retrievedOn);
  if (source.files.length === 0) throw new Error("Treasury source manifest has no files");

  const counts = new Map<number, number>();
  for (const date of dataset.dates) {
    const year = Number(date.slice(0, 4));
    counts.set(year, (counts.get(year) ?? 0) + 1);
  }
  let previousYear = 0;
  let counted = 0;
  for (const file of source.files) {
    if (!Number.isInteger(file.year) || file.year <= previousYear) {
      throw new Error("Treasury source files must be strictly increasing years");
    }
    previousYear = file.year;
    if (file.url !== treasuryYearCsvUrl(file.year)) {
      throw new Error(`Treasury source URL for ${file.year} is not the official yearly CSV`);
    }
    if (!SHA256_HEX.test(file.sha256)) throw new Error(`Treasury ${file.year} hash is malformed`);
    if (counts.get(file.year) !== file.rowCount) {
      throw new Error(`Treasury ${file.year} row count does not match the date list`);
    }
    counted += file.rowCount;
  }
  if (counted !== dataset.dates.length || counts.size !== source.files.length) {
    throw new Error("Treasury dates include a year that is not in the source manifest");
  }
}

function assertFullHistory(dataset: TreasuryParYieldDataset): void {
  const first = dataset.dates[0];
  const last = dataset.dates[dataset.dates.length - 1];
  if (first !== STRUCTURAL_FACTS.seriesStart) {
    throw new Error(`Full Treasury history must start on ${STRUCTURAL_FACTS.seriesStart}`);
  }
  if (!last) throw new Error("Full Treasury history has no last date");
  const lastYear = Number(last.slice(0, 4));
  const years = dataset.source.files.map((file) => file.year);
  for (let year = 1990; year <= lastYear; year += 1) {
    if (!years.includes(year)) throw new Error(`Full Treasury history is missing ${year}`);
  }
  const required = [
    STRUCTURAL_FACTS.seriesStart,
    STRUCTURAL_FACTS.twentyYearIntroduced,
    STRUCTURAL_FACTS.oneMonthIntroduced,
    STRUCTURAL_FACTS.thirtyYearLastBeforeGap,
    "2002-02-19",
    "2006-02-08",
    STRUCTURAL_FACTS.thirtyYearResumed,
    "2018-10-15",
    STRUCTURAL_FACTS.twoMonthIntroduced,
    "2021-12-03",
    STRUCTURAL_FACTS.monotoneConvexSwitch,
    "2022-10-18",
    STRUCTURAL_FACTS.fourMonthIntroduced,
    "2025-02-14",
    STRUCTURAL_FACTS.oneAndHalfMonthIntroduced,
  ];
  for (const date of required) {
    if (date > last) continue;
    if (!dataset.dates.includes(date)) {
      throw new Error(`Full Treasury history is missing ${date}`);
    }
  }
}

function dateIndex(dates: readonly string[], date: string): number {
  let low = 0;
  let high = dates.length - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    const value = dates[mid];
    if (value === date) return mid;
    if (value === undefined || value < date) low = mid + 1;
    else high = mid - 1;
  }
  throw new Error(`No Treasury par yield row for ${date}`);
}

function formatIsoDate(year: number, month: number, day: number): string {
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    year < 1900 ||
    year > 2100
  ) {
    throw new Error(`Invalid Treasury date: ${year}-${month}-${day}`);
  }
  const utc = new Date(Date.UTC(year, month - 1, day));
  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() !== month - 1 ||
    utc.getUTCDate() !== day
  ) {
    throw new Error(`Invalid calendar date: ${year}-${month}-${day}`);
  }
  const monthText = String(month).padStart(2, "0");
  const dayText = String(day).padStart(2, "0");
  return `${String(year).padStart(4, "0")}-${monthText}-${dayText}`;
}

function assertIsoDate(date: string): { utc: Date } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) throw new Error(`Invalid ISO date: ${date}`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const formatted = formatIsoDate(year, month, day);
  if (formatted !== date) throw new Error(`Invalid ISO date: ${date}`);
  return { utc: new Date(Date.UTC(year, month - 1, day)) };
}

function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${label} must be an object`);
  }
  return value as Record<string, unknown>;
}

function readString(value: unknown, label: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${label} must be a string`);
  }
  return value;
}

function readIso(value: unknown, label: string): string {
  const date = readString(value, label);
  assertIsoDate(date);
  return date;
}

function readHistory(value: unknown): TreasuryHistory {
  if (value === "full" || value === "excerpt") return value;
  throw new Error("Treasury history must be full or excerpt");
}

function readSourceFiles(value: unknown): TreasurySourceFile[] {
  const source = asRecord(value, "source");
  if (!Array.isArray(source.files)) throw new Error("Treasury source files must be an array");
  return source.files.map((entry) => {
    const file = asRecord(entry, "source file");
    const year = file.year;
    const rowCount = file.rowCount;
    if (typeof year !== "number" || !Number.isInteger(year)) {
      throw new Error("Treasury source year must be an integer");
    }
    if (typeof rowCount !== "number" || !Number.isInteger(rowCount) || rowCount < 1) {
      throw new Error(`Treasury ${year} rowCount must be a positive integer`);
    }
    return {
      year,
      url: readString(file.url, "url"),
      sha256: readString(file.sha256, "sha256"),
      rowCount,
    };
  });
}

function readRows(value: unknown): unknown[][] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error("Treasury rows must be a non-empty array");
  }
  return value.map((row) => {
    if (!Array.isArray(row) || row.length !== TREASURY_TENORS.length + 1) {
      throw new Error("Treasury row does not match the tenor table");
    }
    return row;
  });
}

function readYield(value: unknown, label: string): number | null {
  if (value === null) return null;
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${label} must be a number or null`);
  }
  return value;
}

function assertDeepEqual(actual: unknown, expected: unknown, label: string): void {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`${label} does not match the Treasury dataset contract`);
  }
}
