import { indexOfDate } from "../../data/syntheticYieldCurve";
import type { YieldCurveDataset } from "../../data/types";

/**
 * Playback for Temporal Current.
 *
 * The clock advances one authored month at a time. Yields are never tweened
 * between snapshots: a frame is either one month or the next. Reduced motion
 * keeps those same steps and slows them. Play is something the viewer starts.
 *
 * Chapter marks use familiar names as navigation. The scenario regime on the
 * snapshot is the label the data actually carries.
 */

export const TRAIL_CHOICES = [6, 12, 24, 36, 60] as const;
export type TrailMonths = (typeof TRAIL_CHOICES)[number];

export const DEFAULT_TRAIL_MONTHS: TrailMonths = 24;
export const DEFAULT_HERO_DATE = "2023-07-01";

export const PLAYBACK_SPEEDS = {
  slow: 360,
  medium: 140,
  fast: 70,
} as const;

export type PlaybackSpeed = keyof typeof PLAYBACK_SPEEDS;
export const DEFAULT_SPEED: PlaybackSpeed = "medium";

export interface RibbonChapter {
  id: string;
  /** Navigation name. Not a replacement for the scenario regime label. */
  label: string;
  /** Illustrative month the mark jumps to. */
  date: string;
  /** Scenario regime id that contains `date`. */
  regimeId: string;
}

export const RIBBON_CHAPTERS: readonly RibbonChapter[] = [
  { id: "volcker", label: "Volcker Peak", date: "1981-06-01", regimeId: "volcker" },
  { id: "moderation", label: "Great Moderation", date: "1993-10-01", regimeId: "expansion-90s" },
  { id: "dotcom", label: "2000 Dot-Com", date: "2000-08-01", regimeId: "dotcom" },
  { id: "gfc", label: "2008 GFC", date: "2008-11-01", regimeId: "crisis" },
  { id: "zlb", label: "2020 ZLB", date: "2020-08-01", regimeId: "covid" },
  { id: "inversion", label: "2022–2023 Inversion", date: "2023-07-01", regimeId: "tightening" },
];

export interface TransportState {
  index: number;
  playing: boolean;
}

export function clampIndex(index: number, length: number): number {
  if (length <= 0) return 0;
  if (!Number.isFinite(index)) return 0;
  return Math.min(length - 1, Math.max(0, Math.round(index)));
}

/** Step one month. Stays put, and stops, on the last snapshot. */
export function advancePlayback(index: number, length: number): TransportState {
  if (length <= 1) return { index: 0, playing: false };
  const current = clampIndex(index, length);
  if (current >= length - 1) return { index: current, playing: false };
  return { index: current + 1, playing: true };
}

/**
 * Start from the current month. From the last month, replay from the first
 * so the regimes can be watched again without a silent wrap mid-scrub.
 */
export function startPlayback(index: number, length: number): TransportState {
  if (length <= 1) return { index: 0, playing: false };
  const current = clampIndex(index, length);
  if (current >= length - 1) return { index: 0, playing: true };
  return { index: current, playing: true };
}

/** A manual date change always pauses. The viewer is driving. */
export function scrubTo(index: number, length: number): TransportState {
  return { index: clampIndex(index, length), playing: false };
}

export function playbackDelay(speed: PlaybackSpeed, reducedMotion: boolean): number {
  const base = PLAYBACK_SPEEDS[speed];
  if (!reducedMotion) return base;
  return Math.max(base * 4, 800);
}

export function chapterById(id: string): RibbonChapter {
  const chapter = RIBBON_CHAPTERS.find((item) => item.id === id);
  if (!chapter) throw new Error(`Unknown ribbon chapter ${id}`);
  return chapter;
}

export function chapterForRegime(regimeId: string): RibbonChapter | undefined {
  return RIBBON_CHAPTERS.find((item) => item.regimeId === regimeId);
}

export function applyChapter(dataset: YieldCurveDataset, chapterId: string): TransportState {
  const chapter = chapterById(chapterId);
  return { index: indexOfDate(dataset, chapter.date), playing: false };
}

export function initialRibbonIndex(dataset: YieldCurveDataset, search: string): number {
  const date = new URLSearchParams(search).get("date");
  if (date) {
    const found = dataset.snapshots.findIndex((snapshot) => snapshot.date === date);
    if (found >= 0) return found;
  }
  return indexOfDate(dataset, DEFAULT_HERO_DATE);
}

export function isTrailChoice(months: number): months is TrailMonths {
  return (TRAIL_CHOICES as readonly number[]).includes(months);
}
