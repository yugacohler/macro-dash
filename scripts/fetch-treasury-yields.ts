/**
 * Download official Daily Treasury Par Yield Curve Rates and write the static dataset.
 *
 *   pnpm fetch:treasury
 *   pnpm fetch:treasury -- --start 1990 --end 2026 --out public/data/treasury-par-yields-daily.json
 *
 * The yield table is a pure function of the CSV bodies. A second run against
 * unchanged files leaves the committed snapshot byte-for-byte alone, including
 * its original retrieval date.
 *
 * Daily updates use `pnpm refresh:treasury`, which fetches the open year only
 * and appends new business days. This command rebuilds the whole archive.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import {
  buildTreasuryParYieldDataset,
  loadTreasuryParYieldDataset,
  serializeTreasuryParYieldDataset,
  sha256Hex,
  treasuryYearCsvUrl,
  type TreasuryYearSource,
} from "../src/data/treasuryParYield.ts";

const DEFAULT_OUT = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../public/data/treasury-par-yields-daily.json",
);

const USER_AGENT = "macro-dash-treasury-import/1.0 (public-domain par yield archive)";

interface CliOptions {
  start: number;
  end: number;
  out: string;
  retrievedOn: string;
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  const sources: TreasuryYearSource[] = [];
  for (let year = options.start; year <= options.end; year += 1) {
    process.stdout.write(`Fetching ${year} Treasury par yields\n`);
    sources.push(await fetchYear(year));
    if (year !== options.end) {
      await new Promise((resolveDelay) => {
        setTimeout(resolveDelay, 150);
      });
    }
  }

  const built = await buildTreasuryParYieldDataset(sources, {
    retrievedOn: options.retrievedOn,
    history: "full",
  });
  let serialized = serializeTreasuryParYieldDataset(built);

  if (existsSync(options.out)) {
    const existing = readFileSync(options.out, "utf8");
    try {
      const previous = await loadTreasuryParYieldDataset(existing);
      const sameYields = previous.contentSha256 === built.contentSha256;
      const sameFiles =
        previous.source.files.length === built.source.files.length &&
        previous.source.files.every(
          (file, index) => file.sha256 === built.source.files[index]?.sha256,
        );
      if (sameYields && sameFiles) {
        const stable = await buildTreasuryParYieldDataset(sources, {
          retrievedOn: previous.source.retrievedOn,
          history: "full",
        });
        const stableText = serializeTreasuryParYieldDataset(stable);
        if (stableText === existing) {
          process.stdout.write(
            `Unchanged ${previous.dates.length} rows (${previous.dates[0]} through ${previous.dates.at(-1)}).\n`,
          );
          return;
        }
        serialized = stableText;
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      process.stderr.write(`Existing dataset failed validation and will be replaced: ${message}\n`);
    }
  }

  const temporary = `${options.out}.tmp`;
  mkdirSync(dirname(options.out), { recursive: true });
  writeFileSync(temporary, serialized);
  renameSync(temporary, options.out);
  const last = built.dates.at(-1);
  process.stdout.write(
    `Wrote ${options.out} (${built.dates.length} rows, ${built.dates[0]} through ${last ?? ""}, ${built.contentSha256}).\n`,
  );
}

async function fetchYear(year: number): Promise<TreasuryYearSource> {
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
  return { year, url, csv, sha256: await sha256Hex(csv) };
}

function parseArgs(argv: readonly string[]): CliOptions {
  const today = new Date().toISOString().slice(0, 10);
  const options: CliOptions = {
    start: 1990,
    end: Number(today.slice(0, 4)),
    out: DEFAULT_OUT,
    retrievedOn: today,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index];
    const value = argv[index + 1];
    if (flag === "--") {
      continue;
    } else if (flag === "--start" && value) {
      options.start = readYear(value);
      index += 1;
    } else if (flag === "--end" && value) {
      options.end = readYear(value);
      index += 1;
    } else if (flag === "--out" && value) {
      options.out = resolve(value);
      index += 1;
    } else if (flag === "--retrieved-on" && value) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        throw new Error(`--retrieved-on must be YYYY-MM-DD, got ${value}`);
      }
      options.retrievedOn = value;
      index += 1;
    } else {
      throw new Error(`Unknown argument: ${flag ?? ""}`);
    }
  }
  if (options.start > options.end) {
    throw new Error(`--start ${options.start} is after --end ${options.end}`);
  }
  return options;
}

function readYear(value: string): number {
  if (!/^\d{4}$/.test(value)) throw new Error(`Expected a four-digit year, got ${value}`);
  return Number(value);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`${message}\n`);
  process.stderr.write(
    "If home.treasury.gov is unreachable, the parser tests still run offline against src/data/fixtures/treasury.\n" +
      "Retry the download with: pnpm fetch:treasury\n",
  );
  process.exitCode = 1;
});
