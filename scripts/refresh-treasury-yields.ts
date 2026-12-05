/**
 * Append new Daily Treasury Par Yield Curve business days to the committed dataset.
 *
 *   pnpm refresh:treasury
 *   pnpm refresh:treasury -- --dry-run
 *
 * Downloads the official yearly CSV for the open year and any later year.
 * Closed years are not fetched. New dates are appended. Stored rows must still
 * match the upstream file. A malformed or revised feed fails before the
 * dataset is replaced. An unchanged feed leaves the file byte-for-byte alone,
 * including its original retrieval date.
 */
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import {
  TREASURY_REFRESH_TIME_ZONE,
  isoDateInTimeZone,
  mergeTreasuryRefresh,
  treasuryRefreshYears,
  type TreasuryRefreshSource,
} from "../src/data/treasuryRefresh.ts";
import {
  loadTreasuryParYieldDataset,
  normalizeTreasuryDate,
  serializeTreasuryParYieldDataset,
  treasuryYearCsvUrl,
  type TreasuryParYieldDataset,
} from "../src/data/treasuryParYield.ts";

const DEFAULT_OUT = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../public/data/treasury-par-yields-daily.json",
);

const USER_AGENT = "macro-dash-treasury-refresh/1.0 (public-domain par yield archive)";

interface CliOptions {
  out: string;
  dryRun: boolean;
  retrievedOn: string;
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  if (!existsSync(options.out)) {
    throw new Error(
      `Stored Treasury dataset is missing at ${options.out}. Refusing to start a new history from the open year.`,
    );
  }

  const existingText = readFileSync(options.out, "utf8");
  const existing = await readStoredDataset(existingText);
  const lastDate = existing.dates[existing.dates.length - 1];
  const firstDate = existing.dates[0];
  if (!lastDate || !firstDate) throw new Error("Stored Treasury dataset has no dates.");

  const years = treasuryRefreshYears(lastDate, options.retrievedOn);
  const openYear = years[0];
  if (openYear === undefined) throw new Error("No Treasury year to refresh");

  const sources: TreasuryRefreshSource[] = [];
  for (let index = 0; index < years.length; index += 1) {
    const year = years[index];
    if (year === undefined) continue;
    process.stdout.write(`Fetching ${year} Treasury par yields\n`);
    const source = await fetchYear(year, openYear);
    if (source) sources.push(source);
    if (index !== years.length - 1) {
      await new Promise((resolveDelay) => {
        setTimeout(resolveDelay, 150);
      });
    }
  }
  if (sources.length === 0) throw new Error("Treasury refresh downloaded no CSV files.");

  const result = await mergeTreasuryRefresh(existing, sources, {
    retrievedOn: options.retrievedOn,
  });
  const span = `${existing.dates.length} rows (${firstDate} through ${lastDate})`;
  if (!result.changed) {
    process.stdout.write(
      options.dryRun
        ? `Dry run: unchanged ${span}. Stored file not written.\n`
        : `Unchanged ${span}.\n`,
    );
    return;
  }

  const serialized = serializeTreasuryParYieldDataset(result.dataset);
  if (serialized === existingText) {
    process.stdout.write(
      options.dryRun
        ? `Dry run: unchanged ${span}. Stored file not written.\n`
        : `Unchanged ${span}.\n`,
    );
    return;
  }

  const appendedFirst = result.appended[0];
  const appendedLast = result.appended[result.appended.length - 1];
  const change =
    result.appended.length > 0 && appendedFirst && appendedLast
      ? `append ${result.appended.length} rows (${appendedFirst} through ${appendedLast})`
      : "update the source manifest with no new rows";
  if (options.dryRun) {
    process.stdout.write(`Dry run: would ${change}. Stored file not written.\n`);
    return;
  }

  writeAtomically(options.out, serialized);
  const writtenLast = result.dataset.dates[result.dataset.dates.length - 1] ?? lastDate;
  process.stdout.write(
    `Wrote ${options.out} (${result.dataset.dates.length} rows, ${result.dataset.dates[0] ?? firstDate} through ${writtenLast}): ${change}.\n`,
  );
}

async function readStoredDataset(text: string): Promise<TreasuryParYieldDataset> {
  try {
    return await loadTreasuryParYieldDataset(text);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Stored Treasury dataset failed validation. Refusing to overwrite it. ${message}`,
      { cause: error },
    );
  }
}

async function fetchYear(year: number, openYear: number): Promise<TreasuryRefreshSource | null> {
  const url = treasuryYearCsvUrl(year);
  let response: Response;
  try {
    response = await fetch(url, {
      headers: {
        accept: "text/csv,text/plain,*/*",
        "user-agent": USER_AGENT,
      },
      signal: AbortSignal.timeout(60_000),
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Could not download ${url}: ${message}`, { cause: error });
  }
  if (response.status === 404 && year > openYear) {
    process.stdout.write(`Treasury CSV ${year} is not published yet (HTTP 404).\n`);
    return null;
  }
  if (!response.ok) {
    throw new Error(`Treasury CSV ${year} returned HTTP ${response.status} for ${url}`);
  }
  const csv = await response.text();
  const start = csv.replace(/^\uFEFF/, "").trimStart();
  if (!start.startsWith("Date")) {
    throw new Error(
      `Treasury CSV ${year} was not a yield curve CSV. First bytes: ${JSON.stringify(csv.slice(0, 120))}`,
    );
  }
  return { year, csv };
}

function writeAtomically(out: string, serialized: string): void {
  const temporary = `${out}.tmp`;
  try {
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(temporary, serialized);
    renameSync(temporary, out);
  } catch (error: unknown) {
    try {
      unlinkSync(temporary);
    } catch {
      // The original dataset is still in place when the replacement did not finish.
    }
    throw error;
  }
}

function parseArgs(argv: readonly string[]): CliOptions {
  const options: CliOptions = {
    out: DEFAULT_OUT,
    dryRun: false,
    retrievedOn: isoDateInTimeZone(new Date(), TREASURY_REFRESH_TIME_ZONE),
  };
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index];
    const value = argv[index + 1];
    if (flag === "--") {
      continue;
    } else if (flag === "--dry-run") {
      options.dryRun = true;
    } else if (flag === "--out" && value) {
      options.out = resolve(value);
      index += 1;
    } else if (flag === "--retrieved-on" && value) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        throw new Error(`--retrieved-on must be YYYY-MM-DD, got ${value}`);
      }
      options.retrievedOn = normalizeTreasuryDate(value);
      index += 1;
    } else {
      throw new Error(`Unknown argument: ${flag ?? ""}`);
    }
  }
  return options;
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`${message}\n`);
  process.stderr.write(
    "The stored dataset was not replaced.\n" +
      "Inspect the upstream file, then retry with: pnpm refresh:treasury -- --dry-run\n",
  );
  process.exitCode = 1;
});
