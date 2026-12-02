const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export function formatLongDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const monthName = MONTHS[Number(match[2]) - 1];
  if (!monthName) return isoDate;
  return `${Number(match[3])} ${monthName} ${match[1]}`;
}

export function formatTenor(maturityMonths: number): string {
  if (Math.abs(maturityMonths - Math.round(maturityMonths)) > 1e-6) {
    return maturityMonths < 12
      ? `${maturityMonths.toFixed(1)}M`
      : `${(maturityMonths / 12).toFixed(2)}Y`;
  }
  const months = Math.round(maturityMonths);
  if (months < 12) return `${months}M`;
  const years = months / 12;
  return Number.isInteger(years) ? `${years}Y` : `${months}M`;
}

/** Basis points with a true minus, so a negative spread is not a hyphenated word. */
export function formatSpreadBp(spreadPct: number): string {
  const basisPoints = Math.round(spreadPct * 100);
  if (basisPoints === 0) return "0 bp";
  const sign = basisPoints > 0 ? "+" : "−";
  return `${sign}${Math.abs(basisPoints)} bp`;
}

export function formatYield(yieldPct: number): string {
  return `${yieldPct.toFixed(2)}%`;
}

/**
 * Signed basis points for Active − Pinned.
 * Null is an em dash: the tenor was not published on one of the two dates.
 */
export function formatDeltaBp(deltaBp: number | null): string {
  if (deltaBp === null || !Number.isFinite(deltaBp)) return "—";
  const rounded = Math.round(deltaBp);
  if (rounded === 0) return "0 bp";
  const sign = rounded > 0 ? "+" : "−";
  return `${sign}${Math.abs(rounded)} bp`;
}

export function formatSpreadOrBlank(spreadPct: number | null): string {
  if (spreadPct === null || !Number.isFinite(spreadPct)) return "Not published";
  return formatSpreadBp(spreadPct);
}

export function formatYieldOrBlank(yieldPct: number | null): string {
  if (yieldPct === null || !Number.isFinite(yieldPct)) return "Not published";
  return formatYield(yieldPct);
}
