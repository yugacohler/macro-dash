import { read2s10s } from "./curveMath";
import type { YieldCurveSnapshot } from "./types";

/**
 * A 2s10s inversion episode is a run of consecutive observations where the
 * 10-year yield minus the 2-year yield is strictly negative.
 * A day with either tenor unpublished, or a day where the spread is zero or
 * positive, ends the run. This is a description of the loaded series, not an
 * NBER recession and not a claim about what caused one.
 */
export interface InversionEpisode {
  start: string;
  end: string;
  startIndex: number;
  endIndex: number;
}

export function inversionEpisodes(snapshots: readonly YieldCurveSnapshot[]): InversionEpisode[] {
  const episodes: InversionEpisode[] = [];
  let open: InversionEpisode | null = null;
  snapshots.forEach((snapshot, index) => {
    const spread = read2s10s(snapshot);
    const inverted = spread !== null && spread < 0;
    if (!inverted) {
      if (open) episodes.push(open);
      open = null;
      return;
    }
    if (!open) {
      open = { start: snapshot.date, end: snapshot.date, startIndex: index, endIndex: index };
      return;
    }
    open.end = snapshot.date;
    open.endIndex = index;
  });
  if (open) episodes.push(open);
  return episodes;
}

export function episodeAt(
  episodes: readonly InversionEpisode[],
  index: number,
): InversionEpisode | null {
  return (
    episodes.find((episode) => index >= episode.startIndex && index <= episode.endIndex) ?? null
  );
}
