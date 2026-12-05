/**
 * Append new official par-yield business days without rewriting stored history.
 *
 * The daily job downloads the yearly CSV for the open year (the year of the
 * last stored date) and any later year. Closed years stay as they were
 * committed. Overlapping dates must match. A mismatch, a dropped date, or a
 * malformed file throws before a replacement dataset is returned.
 */
import {
  TREASURY_TENORS,
  buildTreasuryDatasetFromColumns,
  normalizeTreasuryDate,
  parseTreasuryCsv,
  sha256Hex,
  treasuryYearCsvUrl,
  type TreasuryParYieldDataset,
  type TreasurySourceFile,
  type TreasuryTenorId,
} from "./treasuryParYield.ts";

export const TREASURY_REFRESH_TIME_ZONE = "America/New_York";

export interface TreasuryRefreshSource {
  year: number;
  csv: string;
}

export interface TreasuryRefreshMerge {
  dataset: TreasuryParYieldDataset;
  /** New observation dates, oldest first. */
  appended: readonly string[];
  /** False when the stored yields and the source manifest are already current. */
  changed: boolean;
}

export function isoDateInTimeZone(now: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  if (!year || !month || !day) {
    throw new Error(`Could not read the calendar date in ${timeZone}`);
  }
  return normalizeTreasuryDate(`${year}-${month}-${day}`);
}

/** Years whose official CSV can contain a business day after the stored history. */
export function treasuryRefreshYears(lastStoredDate: string, today: string): number[] {
  const last = normalizeTreasuryDate(lastStoredDate);
  const current = normalizeTreasuryDate(today);
  if (current < last) {
    throw new Error(`Refresh date ${current} is before stored history ending ${last}`);
  }
  const start = Number(last.slice(0, 4));
  const end = Number(current.slice(0, 4));
  const years: number[] = [];
  for (let year = start; year <= end; year += 1) years.push(year);
  return years;
}

function formatYield(value: number | null): string {
  return value === null ? "null" : value.toFixed(2);
}

function fullRow(
  values: ReadonlyMap<TreasuryTenorId, number | null>,
): Map<TreasuryTenorId, number | null> {
  const row = new Map<TreasuryTenorId, number | null>();
  for (const tenor of TREASURY_TENORS) {
    const printed = values.get(tenor.id);
    row.set(tenor.id, printed === undefined ? null : printed);
  }
  return row;
}

/**
 * Merge open-year CSVs into a stored dataset.
 * The returned dataset copies columns. `existing` is not mutated.
 * Official CSV files are newest-first; new dates are sorted into ascending order.
 */
export async function mergeTreasuryRefresh(
  existing: TreasuryParYieldDataset,
  sources: readonly TreasuryRefreshSource[],
  options: { retrievedOn: string },
): Promise<TreasuryRefreshMerge> {
  const retrievedOn = normalizeTreasuryDate(options.retrievedOn);
  const lastDate = existing.dates[existing.dates.length - 1];
  if (!lastDate) {
    throw new Error("Stored Treasury dataset has no dates. Refusing to replace it.");
  }
  if (sources.length === 0) throw new Error("No Treasury CSV sources for the refresh");

  const openYear = Number(lastDate.slice(0, 4));
  const ordered = [...sources].sort((left, right) => left.year - right.year);
  for (let index = 0; index < ordered.length; index += 1) {
    const source = ordered[index];
    const previous = ordered[index - 1];
    if (!source || !Number.isInteger(source.year)) {
      throw new Error("Treasury refresh year is not an integer");
    }
    if (previous && source.year === previous.year) {
      throw new Error(`Duplicate Treasury year: ${source.year}`);
    }
    if (previous && source.year !== previous.year + 1) {
      throw new Error(
        `Treasury refresh years must be contiguous. Found ${previous.year} then ${source.year}.`,
      );
    }
  }
  const first = ordered[0];
  if (!first || first.year !== openYear) {
    throw new Error(
      `Treasury refresh must start at the open year ${openYear} (stored history ends ${lastDate}), found ${first?.year ?? "none"}.`,
    );
  }

  const byDate = new Map<string, Map<TreasuryTenorId, number | null>>();
  const fileUpdates = new Map<number, { sha256: string; rowCount: number }>();
  for (const source of ordered) {
    const parsed = parseTreasuryCsv(source.csv, {
      year: source.year,
      allowEmpty: true,
    });
    if (parsed.rows.length === 0) {
      if (source.year === openYear) {
        throw new Error(
          `Treasury CSV for ${source.year} has no rows. Refusing to truncate history.`,
        );
      }
      continue;
    }
    for (const row of parsed.rows) {
      if (byDate.has(row.date)) throw new Error(`Duplicate Treasury observation date: ${row.date}`);
      byDate.set(row.date, fullRow(row.values));
    }
    fileUpdates.set(source.year, {
      sha256: await sha256Hex(source.csv),
      rowCount: parsed.rows.length,
    });
  }

  const indexByDate = new Map<string, number>();
  existing.dates.forEach((date, index) => indexByDate.set(date, index));

  for (const [date, index] of indexByDate) {
    const year = Number(date.slice(0, 4));
    if (!fileUpdates.has(year)) continue;
    const upstream = byDate.get(date);
    if (!upstream) {
      throw new Error(
        `Treasury CSV for ${year} is missing stored date ${date}. Refusing to truncate history.`,
      );
    }
    for (const tenor of TREASURY_TENORS) {
      const stored = existing.columns[tenor.id][index];
      const printed = upstream.get(tenor.id);
      if (stored === undefined || printed === undefined) {
        throw new Error(`Missing ${tenor.id} on ${date}`);
      }
      if (printed !== stored) {
        throw new Error(
          `Treasury ${date} ${tenor.id} changed from ${formatYield(stored)} to ${formatYield(printed)}. Refusing to rewrite stored history.`,
        );
      }
    }
  }

  const appended: string[] = [];
  for (const date of byDate.keys()) {
    if (indexByDate.has(date)) continue;
    if (date <= lastDate) {
      throw new Error(
        `Treasury CSV contains ${date}, which is before the stored end ${lastDate} and is not in the dataset. Refusing to insert into history.`,
      );
    }
    appended.push(date);
  }
  appended.sort();

  let manifestChanged = false;
  const files: TreasurySourceFile[] = existing.source.files.map((file) => {
    const update = fileUpdates.get(file.year);
    if (!update) return file;
    if (update.sha256 === file.sha256 && update.rowCount === file.rowCount) return file;
    manifestChanged = true;
    return {
      year: file.year,
      url: treasuryYearCsvUrl(file.year),
      sha256: update.sha256,
      rowCount: update.rowCount,
    };
  });
  for (const source of ordered) {
    if (existing.source.files.some((file) => file.year === source.year)) continue;
    const update = fileUpdates.get(source.year);
    if (!update) continue;
    manifestChanged = true;
    files.push({
      year: source.year,
      url: treasuryYearCsvUrl(source.year),
      sha256: update.sha256,
      rowCount: update.rowCount,
    });
  }

  if (appended.length === 0 && !manifestChanged) {
    return { dataset: existing, appended, changed: false };
  }

  const dates = [...existing.dates, ...appended];
  const columns = {} as Record<TreasuryTenorId, (number | null)[]>;
  for (const tenor of TREASURY_TENORS) {
    const column = [...existing.columns[tenor.id]];
    for (const date of appended) {
      const upstream = byDate.get(date);
      const printed = upstream?.get(tenor.id);
      if (!upstream || printed === undefined) throw new Error(`Missing ${tenor.id} on ${date}`);
      column.push(printed);
    }
    columns[tenor.id] = column;
  }

  const dataset = await buildTreasuryDatasetFromColumns({
    history: existing.history,
    retrievedOn,
    files,
    dates,
    columns,
  });
  return { dataset, appended, changed: true };
}
