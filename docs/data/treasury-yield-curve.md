# Treasury par yield curve

Research for the canonical yield series. Verified 2026-12-01 against Treasury and Federal Reserve Board primary pages, and against the official yearly CSVs imported by `pnpm fetch:treasury`.

This is research, not legal advice.

## Recommendation

**Canonical source:** U.S. Department of the Treasury, Daily Treasury Par Yield Curve Rates. Not FRED, and not a vendor.

**Format:**

1. Historical backfill uses the official yearly CSV, one file per year from 1990 through the latest published year.
2. A later daily refresh can use the documented XML year feed or the current-day XML file. A missing element means no observation. Treasury no longer emits `m:null` tags.
3. The committed store is `public/data/treasury-par-yields-daily.json`. Each row is an observation date plus one cell per tenor. A cell is the official two-decimal print, in percent per annum, or `null`. The file records the source URL, the SHA-256 of each CSV, the retrieval date, and the methodology regime.
4. FRED `DGS*` (H.15, Board of Governors) is a cross-check only. It is not the system of record. The public dataset should not depend on FRED's terms for the canonical yields.

No official Treasury rate limit is documented. The yearly files are small. The importer requests one year at a time. The FRED API allows **120 requests per minute** (HTTP 429 above that) and requires a free API key. Macro Dash does not use that API for this series.

Regenerate the snapshot with:

```bash
pnpm fetch:treasury
```

Optional bounds: `pnpm fetch:treasury -- --start 1990 --end 2026`. A second run on unchanged CSVs leaves the file byte-for-byte identical, including the original retrieval date. The parser can also be checked offline. The fixtures in `src/data/fixtures/treasury/` are verbatim excerpts of the official files, and `pnpm test` does not download anything.

The snapshot retrieved on 2026-12-01 has **9,234** business-day rows, **1990-01-02** through **2026-11-30**. Treasury had not yet published 2026-12-01. That prefix stays pinned. Later business days are appended by the daily refresh below.

## Daily refresh

`pnpm refresh:treasury` keeps the committed file current.

```bash
pnpm refresh:treasury
pnpm refresh:treasury -- --dry-run
```

It downloads the official yearly CSV for the open year (the year of the last stored date) and any later calendar year. Closed years are not fetched. The same parser as `pnpm fetch:treasury` checks the header, tenor columns, dates, and yields. Empty cells, `N/A`, and `Not published` stay null. A number has to be an exact two-decimal yield from 0 through 30 percent per annum.

The merge is idempotent:

- A date already stored must match the upstream print. A different number aborts the run.
- A stored date missing from that year's CSV aborts the run. History is not truncated.
- A date that would have to be inserted before the stored end aborts the run.
- Dates after the stored end are appended in calendar order. The official file is newest-first; the stored file stays oldest-first.
- Duplicate dates, weekend rows, unknown tenor headers, and malformed CSV abort the run.
- When the CSV bytes and the yields are unchanged, the file is left alone, including `retrievedOn`.
- The replacement is written to a temporary file and renamed only after validation. A failed run does not replace the stored dataset.

There is one download attempt per year, with a 60 second timeout and no retry loop. A later year that Treasury has not published yet (HTTP 404) is skipped. Any other HTTP error, or a body that is not the yield CSV, fails the run.

`pnpm fetch:treasury` remains the full rebuild. Use it to audit closed years. The daily job does not re-download them. A new tenor header fails until the loader knows that column, so an unpublished series cannot be silently dropped or invented.

GitHub Actions workflow **Refresh Treasury yields** (`.github/workflows/refresh-treasury.yml`) runs at 00:30 UTC Tuesday through Saturday. That is 7:30 p.m. Eastern Standard Time and 8:30 p.m. Eastern Daylight Time, after the usual 6:00 p.m. ET publication. It also runs from **Run workflow**. The job ingests, runs `pnpm ci`, and pushes the dataset to `main` only when the file changed and the gate passed. A `GITHUB_TOKEN` push does not start `deploy.yml`, so the same workflow calls the deploy workflow on that commit. The client still reads the committed file. It does not call Treasury at runtime.

A failed run is the alert. It is visible on the Actions tab, and the previous dataset stays on `main`. No new secret or paid service is involved. If a publication is delayed past the evening run, the next weekday fetches the open year again and appends every business day still missing. `workflow_dispatch` can do that the same day.

## Official feeds

Human and archive pages:

- [Daily Treasury Par Yield Curve Rates](https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_yield_curve)
- [Interest Rate Statistics](https://home.treasury.gov/policy-issues/financing-the-government/interest-rate-statistics)
- [CSV archives](https://home.treasury.gov/interest-rates-data-csv-archive/)
- [Daily Treasury Rate Archives](https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rate-archives) (packages through 2023)
- [XML developer documentation](https://home.treasury.gov/treasury-daily-interest-rate-xml-feed)
- [Developer notice](https://home.treasury.gov/developer-notice-xml-changes) (tenor additions, URL moves, pagination)

Yearly CSV, the URL the importer uses:

```text
https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv/<YEAR>/all?type=daily_treasury_yield_curve&field_tdr_date_value=<YEAR>&page&_format=csv
```

`<YEAR>` runs from 1990 onward. The same path without `&page&_format=csv` also returned CSV on the verification date. The importer uses the form above.

Multi-year archives that were retrieved while checking the research, and that agree with the yearly files on the spot dates below:

- https://home.treasury.gov/system/files/276/yield-curve-rates-1990-2000.csv
- https://home.treasury.gov/system/files/276/yield-curve-rates-2001-2010.csv
- https://home.treasury.gov/system/files/276/yield-curve-rates-2011-2020.csv

XML:

- Year: `https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value=YYYY`
- Month: add `&field_tdr_date_value_month=YYYYMM`
- All years, 300 rows per page, zero-based, until the entry payload is empty: `&field_tdr_date_value=all&page=N`
- Current-day file named in the developer notice: https://home.treasury.gov/sites/default/files/interest-rates/yield.xml

The par-curve data key is `daily_treasury_yield_curve`. Related keys, outside the flagship series: `daily_treasury_bill_rates`, `daily_treasury_long_term_rate`, `daily_treasury_real_yield_curve`, `daily_treasury_real_long_term`.

Treasury documents the daily par curve **from 1990**. The 1990 CSV begins **1990-01-02**.

## Tenors

Current columns (2025–2026 header): **1 Mo, 1.5 Month, 2 Mo, 3 Mo, 4 Mo, 6 Mo, 1 Yr, 2 Yr, 3 Yr, 5 Yr, 7 Yr, 10 Yr, 20 Yr, 30 Yr**.

These are **constant-maturity par yields** read off Treasury's fitted curve, not transaction prints of particular CUSIPs. The 2025–2026 files label the 6-week point `1.5 Month`. The loader also accepts `1.5 Mo`.

| Tenor                      | First official non-empty date                                                                                             | What the CSVs and the primary pages say                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 3 Mo, 6 Mo, 1–10 Yr, 30 Yr | 1990-01-02                                                                                                                | First row: 3 Mo **7.83**, 30 Yr **8.00**. [1990–2000 archive](https://home.treasury.gov/system/files/276/yield-curve-rates-1990-2000.csv). XML says the series is available from 1990.                                                                                                                                                                                                                                                                                                |
| 20 Yr                      | **1993-10-01** (**6.12**)                                                                                                 | The 1993-09-30 cell is blank. This is the CMT series, not a claim that a 20-year bond was outstanding on every later day. The **20-year bond** was reintroduced as an input on **2020-05-20**. Before that, under the Hermite method, Treasury used off-the-run composites in the 20-year sector ([methodology](https://home.treasury.gov/policy-issues/financing-the-government/interest-rate-statistics/treasury-yield-curve-methodology)).                                         |
| 1 Mo                       | **2001-07-31** (**3.67**)                                                                                                 | The 2001-07-30 cell is blank. The official file is the source for the start date.                                                                                                                                                                                                                                                                                                                                                                                                     |
| 30 Yr gap                  | Last value **2002-02-15** (**5.37**). Blank from **2002-02-19** through **2006-02-08**. Resumes **2006-02-09** (**4.51**) | Years 2003–2005 omit the column entirely. [H.15 footnote 9](https://www.federalreserve.gov/releases/h15/) says the series was discontinued on **February 18, 2002** and reintroduced on **February 9, 2006**. 2002-02-18 was a federal holiday, so there is no row that day. From 2002-02-18 to 2006-02-09 Treasury published a 20-year-to-30-year adjustment factor (same footnote). Do not splice that factor into the official 30-year history without labeling it as an estimate. |
| 2 Mo                       | **2018-10-16** (**2.22**)                                                                                                 | First 8-week bill auction. Announced in the [1 Aug 2018 quarterly refunding](https://home.treasury.gov/news/press-releases/sm449). The 2018-10-15 cell is blank.                                                                                                                                                                                                                                                                                                                      |
| 4 Mo                       | **2022-10-19** (**4.32**)                                                                                                 | 17-week bill. First benchmark auction announced 18 Oct and auctioned 19 Oct ([3 Aug 2022 refunding](https://home.treasury.gov/news/press-releases/jy0908), [developer notice](https://home.treasury.gov/developer-notice-xml-changes)). The 2022-10-18 cell is blank.                                                                                                                                                                                                                 |
| 1.5 Month                  | **2025-02-18** (**4.41**)                                                                                                 | 6-week bill added as an input. The 1.5-month CMT starts the same day ([developer notice, 18 Feb 2025](https://home.treasury.gov/developer-notice-xml-changes)). The methodology page was revised that day. XML element: `BC_1_5MONTH`. The 2025-02-14 cell is blank.                                                                                                                                                                                                                  |

Issuance policy for the bond, as distinct from the constant-maturity series: suspension was discussed in late 2001, and reintroduction was announced in 2005 ([JS-2674](https://home.treasury.gov/news/press-releases/js2674)).

Do not invent values before a first print, or inside the 30-year gap. The loader stores those cells as `null`.

Two other blanks are real and must stay null. They are not structural introductions:

- 3-month is blank on **2008-12-10**, **2008-12-18**, and **2008-12-24**. On 2008-12-10 the 1-month print is **0.00**, which is a published zero, not a missing cell.
- **2010-10-11** is present as a row and blank across every tenor. The neighboring rows are not blank (10-year **2.41** on 2010-10-08 and **2.44** on 2010-10-12). Nothing is interpolated across that row.

## Methodology

Primary pages: [Treasury Yield Curve Methodology](https://home.treasury.gov/policy-issues/financing-the-government/interest-rate-statistics/treasury-yield-curve-methodology) (revised **18 Feb 2025**) and the [Yield Curve Methodology Change Information Sheet](https://home.treasury.gov/policy-issues/financing-the-government/yield-curve-methodology-change-information-sheet).

- The official curve is a **par yield curve**.
- **Since 2021-12-06** the method is **monotone convex**. Inputs are indicative bid-side market quotations, not transactions, for the most recently auctioned securities. The Federal Reserve Bank of New York obtains them at or near **3:30 p.m.** each trading day. Prices are converted to yields. Instantaneous forwards are bootstrapped so the input instruments are priced without error. A monotone convex interpolation of the forwards, midway between inputs, produces the par rates.
- **Inputs in the 18 Feb 2025 text:** the most recently auctioned **4-, 6-, 8-, 13-, 17-, 26-, and 52-week bills**, the **2-, 3-, 5-, 7-, and 10-year notes**, and the **20- and 30-year bonds**. Bill inputs are bid discount rates corresponding to bond-equivalent yields.
- **Before 2021-12-06** the method was a **quasi-cubic Hermite spline**. It treated secondary-market yields as if they were already a par curve, and it often needed ad hoc inputs (off-the-run 20-year composites before 2020-05-20, interpolated yields, rolled-down securities). Treasury states that the pre-switch Hermite rates **remain official**. In the yearly CSVs the last Hermite row is **2021-12-03** (a Friday). 2021-12-04 and 2021-12-05 are a weekend and are absent. **2021-12-06** is the first monotone-convex row. A series that crosses the switch mixes two official methods. Say so.
- Treasury's comparison from 2020-10-01 to 2021-09-30: average monotone-convex minus Hermite differences on nominal constant-maturity points were **−0.1 to 0.5 basis points** (standard deviations 0.2 to 1.0 basis points). Real constant-maturity differences were larger. The information sheet points at comparison CSVs. The exact archive URL for those comparison files was not confirmed here. The sheet itself is the citation.
- Treasury does not publish its implementation. It says researchers should be able to approximately match the results with another bootstrap and a monotone convex method. Macro Dash **displays the published par rates**. It does not recompute a competing official curve. A reconstruction, if one is ever tried, has to be labeled as a reconstruction.
- Treasury reserves the right to add, remove, or change inputs and the method.

A surface or ribbon drawn between tenors is a **second** interpolation. It has to stay visually distinct from the official knots. See [inspiration.md](../design/inspiration.md).

## Publication, missing days, revisions

- Rates are **usually available by 6:00 p.m. Eastern Time** each trading day, and may be delayed ([methodology](https://home.treasury.gov/policy-issues/financing-the-government/interest-rate-statistics/treasury-yield-curve-methodology)).
- [H.15](https://www.federalreserve.gov/releases/h15/) republishes Treasury constant-maturity yields and is posted Monday–Friday at 4:15 p.m. when the Board is open. The page does not state the time zone. Prefer Treasury's 6:00 p.m. ET statement for an ingestion deadline.
- The CSVs have **no weekend rows**. Missing weekdays are market holidays. Confirmed absent in the 2026-12-01 snapshot: 2025-01-20, 2025-02-17, 2025-06-19, 2025-11-27, 2025-12-25, 2024-12-25, 2026-01-01, and 2026-11-26. Key off the official dates, not a weekday calendar.
- No Treasury statement was found that already-published nominal par yields are routinely revised. The methodology sheet says the pre-switch rates stay official. Snapshot what we ingest. Do not assume ALFRED-style vintages for these points unless a revision is actually observed. GDP and CPI are different: they are revised. See [redistribution.md](redistribution.md).

## Licensing

No sentence on the Treasury data pages was found that says "these CSVs are public domain" in those words. The basis is the statute for U.S. government works.

- [17 U.S.C. § 105(a)](https://www.copyright.gov/title17/92chap1.html#105): copyright protection is not available for a work of the United States Government.
- [USAGov on government copyright](https://www.usa.gov/government-copyright): a government work is made by an officer or employee as part of official duties. Not everything on a federal site is a government work (third-party material, and logos). Do not use an agency seal in a way that implies endorsement. A U.S. government work may still be subject to copyright claims outside the United States.

The daily par yields are official statistics produced by Treasury. Cite **U.S. Department of the Treasury**. There is no fee.

FRED access is a separate contract even when the underlying series is a government work. The redistribution matrix is in [redistribution.md](redistribution.md).

## FRED and H.15, as a check only

Example: [DGS10](https://fred.stlouisfed.org/series/DGS10), _Market Yield on U.S. Treasury Securities at 10-Year Constant Maturity_. Source: Board of Governors. Release: H.15. The notes point back to Treasury's methodology. The same pattern covers `DGS1MO`, `DGS2MO`, `DGS3MO`, `DGS4MO`, `DGS6MO`, `DGS1`, `DGS2`, `DGS3`, `DGS5`, `DGS7`, `DGS20`, and `DGS30`. Confirm the ids at the time of a check. A 1.5-month `DGS*` id was not confirmed on 2026-12-01.

H.15 history can start **before 1990** (DGS10 on FRED goes back to 1962-01-02). That longer history is outside the Daily Par Yield Curve page, which starts in 1990. Do not silently extend the flagship surface before 1990.

Board reuse: "Unless otherwise indicated, information on Board's website is in the public domain and may be copied and distributed without permission. Please cite to the Board as the source." Logos and seals are restricted. https://www.federalreserve.gov/disclaimer.htm

[FRED terms](https://fred.stlouisfed.org/legal/terms/) are stricter than the underlying federal data. Series are classed as copyrighted and pre-approval required, copyrighted and citation required, or public domain and citation requested. Public-domain and citation-required series may be used for internal commercial uses and displayed in textbooks, newsletters, or client reports with attribution to **FRED and the original source**. The terms forbid passing FRED off as your product, disruptive scraping, and redistributing third-party proprietary content for commercial use without the owner's permission. Keep FRED logos on FRED-generated charts. Do not imply a St. Louis Fed endorsement.

The [FRED API](https://fred.stlouisfed.org/docs/api/fred/) needs a key ([API keys](https://fred.stlouisfed.org/docs/api/api_key.html)). The [API terms](https://fred.stlouisfed.org/docs/api/terms_of_use.html) say that offering the API does not override third-party copyrights. The [error documentation](https://fred.stlouisfed.org/docs/api/fred/errors.html) sets the limit at **120 requests per minute**, then HTTP 429, with a possible temporary block. An app that calls the API for other people has to expose those terms and use appropriate keys.

**Practical rule:** download Treasury CSV or XML for the official yield dataset and cite Treasury. Use FRED `DGS*` only as a QA diff. If a FRED-retrieved series is ever shown, cite "Board of Governors of the Federal Reserve System (US), via FRED" and follow the API and site terms.

## Open items

- The exact archive URL of the monotone-convex versus Hermite comparison CSVs named on the information sheet.
- Whether FRED has added a 1.5-month `DGS*` id.
- No published Treasury rate-limit number. Revisit if a download is throttled.

## Sources

- https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_yield_curve
- https://home.treasury.gov/policy-issues/financing-the-government/interest-rate-statistics
- https://home.treasury.gov/interest-rates-data-csv-archive/
- https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rate-archives
- https://home.treasury.gov/treasury-daily-interest-rate-xml-feed
- https://home.treasury.gov/developer-notice-xml-changes
- https://home.treasury.gov/policy-issues/financing-the-government/interest-rate-statistics/treasury-yield-curve-methodology
- https://home.treasury.gov/policy-issues/financing-the-government/yield-curve-methodology-change-information-sheet
- https://home.treasury.gov/news/press-releases/sm449
- https://home.treasury.gov/news/press-releases/jy0908
- https://home.treasury.gov/news/press-releases/js2674
- https://www.federalreserve.gov/releases/h15/
- https://www.federalreserve.gov/disclaimer.htm
- https://fred.stlouisfed.org/series/DGS10
- https://fred.stlouisfed.org/legal/terms/
- https://fred.stlouisfed.org/docs/api/fred/
- https://fred.stlouisfed.org/docs/api/api_key.html
- https://fred.stlouisfed.org/docs/api/terms_of_use.html
- https://fred.stlouisfed.org/docs/api/fred/errors.html
- https://www.copyright.gov/title17/92chap1.html#105
- https://www.usa.gov/government-copyright
