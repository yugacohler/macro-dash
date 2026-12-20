/**
 * Playback for the flagship Yield Landscape.
 *
 * Play walks the highlighted slice from one terrain column to the next.
 * On the official series those columns are the last published business day
 * of each month. On the synthetic series each snapshot is already a month.
 * A frame is always one of those prints. Yields are never tweened, and a
 * missing tenor is never filled. Reduced motion keeps the same steps and
 * slows them. Play is something the viewer starts, and it stops on the
 * last column instead of wrapping.
 */

export const LANDSCAPE_PLAYBACK_SPEEDS = ["slow", "medium", "fast"] as const;

export type LandscapePlaybackSpeed = (typeof LANDSCAPE_PLAYBACK_SPEEDS)[number];

/** Milliseconds between terrain columns. */
export const LANDSCAPE_PLAYBACK_MS: Record<LandscapePlaybackSpeed, number> = {
  slow: 480,
  medium: 200,
  fast: 90,
};

export const DEFAULT_LANDSCAPE_SPEED: LandscapePlaybackSpeed = "medium";

export interface SurfaceTransport {
  /** Index into the full daily (or monthly) series, always a terrain column. */
  index: number;
  playing: boolean;
}

export function landscapePlaybackDelay(
  speed: LandscapePlaybackSpeed,
  reducedMotion: boolean,
): number {
  const base = LANDSCAPE_PLAYBACK_MS[speed];
  if (!reducedMotion) return base;
  return Math.max(base * 4, 800);
}

/**
 * Advance to the next terrain column.
 *
 * `columns` is the ascending list of series indices the mesh is built from.
 * A day that sits inside a month already highlights that month's column, so
 * the step lands on the following column and the slice actually moves.
 * The returned index is always one of `columns`.
 */
export function advanceSurfacePlayback(
  dailyIndex: number,
  columns: readonly number[],
): SurfaceTransport {
  if (columns.length === 0) return { index: 0, playing: false };
  const lastSlot = columns.length - 1;
  const last = columns[lastSlot] ?? 0;
  if (columns.length === 1) return { index: last, playing: false };

  const containing = columns.findIndex((column) => column >= dailyIndex);
  if (containing < 0) return { index: last, playing: false };
  const nextSlot = containing + 1;
  if (nextSlot > lastSlot) return { index: columns[containing] ?? last, playing: false };
  return { index: columns[nextSlot] ?? last, playing: true };
}

/**
 * Start from the current day. From the last terrain column, replay from the
 * first so the history can be watched again.
 */
export function startSurfacePlayback(
  dailyIndex: number,
  columns: readonly number[],
): SurfaceTransport {
  if (columns.length <= 1) return { index: columns[0] ?? 0, playing: false };
  const last = columns[columns.length - 1] ?? 0;
  if (dailyIndex >= last) return { index: columns[0] ?? 0, playing: true };
  return { index: dailyIndex, playing: true };
}
