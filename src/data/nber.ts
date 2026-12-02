/**
 * NBER U.S. business cycle contractions that fall inside the 1990–2026 window.
 * Months are the Business Cycle Dating Committee's peak-to-trough dates.
 * The peak month and the trough month are inclusive. Nothing outside this list
 * is treated as a recession: the app does not guess turning points the
 * committee has not announced.
 *
 * Source: NBER Business Cycle Dating Committee,
 * https://www.nber.org/research/business-cycle-dating
 */

export const NBER_SOURCE = "NBER Business Cycle Dating Committee";

export interface NberContraction {
  id: string;
  /** Peak month–trough month, as the committee publishes it. */
  label: string;
  /** Inclusive first calendar day of the peak month. */
  start: string;
  /** Inclusive last calendar day of the trough month. */
  end: string;
}

export const NBER_CONTRACTIONS: readonly NberContraction[] = [
  {
    id: "1990",
    label: "Jul 1990–Mar 1991",
    start: "1990-07-01",
    end: "1991-03-31",
  },
  {
    id: "2001",
    label: "Mar 2001–Nov 2001",
    start: "2001-03-01",
    end: "2001-11-30",
  },
  {
    id: "2008",
    label: "Dec 2007–Jun 2009",
    start: "2007-12-01",
    end: "2009-06-30",
  },
  {
    id: "2020",
    label: "Feb 2020–Apr 2020",
    start: "2020-02-01",
    end: "2020-04-30",
  },
];

/** The contraction that contains this calendar day, or null. */
export function recessionOn(isoDate: string): NberContraction | null {
  return (
    NBER_CONTRACTIONS.find(
      (contraction) => isoDate >= contraction.start && isoDate <= contraction.end,
    ) ?? null
  );
}

/** Contractions whose inclusive span overlaps the inclusive `[start, end]` range. */
export function contractionsOverlapping(start: string, end: string): NberContraction[] {
  const rangeStart = start <= end ? start : end;
  const rangeEnd = start <= end ? end : start;
  return NBER_CONTRACTIONS.filter(
    (contraction) => contraction.start <= rangeEnd && contraction.end >= rangeStart,
  );
}

export interface IndexSpan {
  start: number;
  end: number;
}

/** First and last indexes whose dates fall inside the contraction. Null if none do. */
export function contractionIndexSpan(
  dates: readonly string[],
  contraction: NberContraction,
): IndexSpan | null {
  let start = -1;
  let end = -1;
  dates.forEach((date, index) => {
    if (date < contraction.start || date > contraction.end) return;
    if (start < 0) start = index;
    end = index;
  });
  if (start < 0 || end < 0) return null;
  return { start, end };
}
