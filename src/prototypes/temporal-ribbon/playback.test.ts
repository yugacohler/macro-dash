import { describe, expect, it } from "vitest";
import { isInverted2s10s } from "../../data/curveMath";
import { buildSyntheticYieldCurve, regimeById } from "../../data/syntheticYieldCurve";
import {
  DEFAULT_HERO_DATE,
  DEFAULT_SPEED,
  DEFAULT_TRAIL_MONTHS,
  PLAYBACK_SPEEDS,
  RIBBON_CHAPTERS,
  TRAIL_CHOICES,
  advancePlayback,
  applyChapter,
  chapterForRegime,
  initialRibbonIndex,
  isTrailChoice,
  playbackDelay,
  scrubTo,
  startPlayback,
} from "./playback";

const dataset = buildSyntheticYieldCurve();
const length = dataset.snapshots.length;

describe("ribbon playback", () => {
  it("steps one month and stops on the last snapshot", () => {
    expect(advancePlayback(0, length)).toEqual({ index: 1, playing: true });
    expect(advancePlayback(length - 1, length)).toEqual({ index: length - 1, playing: false });
    expect(advancePlayback(3.2, 5)).toEqual({ index: 4, playing: true });
    expect(advancePlayback(0, 1)).toEqual({ index: 0, playing: false });
    expect(advancePlayback(Number.NaN, length).index).toBe(1);
  });

  it("starts at the current month and replays from the beginning at the end", () => {
    expect(startPlayback(10, length)).toEqual({ index: 10, playing: true });
    expect(startPlayback(length - 1, length)).toEqual({ index: 0, playing: true });
    expect(startPlayback(0, 1)).toEqual({ index: 0, playing: false });
  });

  it("pauses whenever the viewer scrubs", () => {
    expect(scrubTo(10.4, length)).toEqual({ index: 10, playing: false });
    expect(scrubTo(-8, length)).toEqual({ index: 0, playing: false });
    expect(scrubTo(99_999, length)).toEqual({ index: length - 1, playing: false });
    expect(scrubTo(Number.NaN, length)).toEqual({ index: 0, playing: false });
  });

  it("orders speeds and slows reduced motion without changing the step", () => {
    expect(PLAYBACK_SPEEDS.slow).toBeGreaterThan(PLAYBACK_SPEEDS.medium);
    expect(PLAYBACK_SPEEDS.medium).toBeGreaterThan(PLAYBACK_SPEEDS.fast);
    expect(playbackDelay("slow", false)).toBeGreaterThan(playbackDelay("medium", false));
    expect(playbackDelay("medium", false)).toBeGreaterThan(playbackDelay("fast", false));
    expect(playbackDelay("fast", true)).toBeGreaterThanOrEqual(800);
    expect(playbackDelay("fast", true)).toBeGreaterThan(playbackDelay("slow", false));
    expect(DEFAULT_SPEED).toBe("medium");
  });
});

describe("ribbon regime marks", () => {
  it("jumps to the scenario month and pauses", () => {
    for (const chapter of RIBBON_CHAPTERS) {
      const next = applyChapter(dataset, chapter.id);
      const snapshot = dataset.snapshots[next.index];
      expect(next.playing).toBe(false);
      expect(snapshot?.date).toBe(chapter.date);
      expect(snapshot?.regimeId).toBe(chapter.regimeId);
      expect(chapterForRegime(chapter.regimeId)?.id).toBe(chapter.id);
      expect(regimeById(dataset, chapter.regimeId).label.length).toBeGreaterThan(0);
    }
    expect(chapterForRegime("zirp")).toBeUndefined();
    expect(() => applyChapter(dataset, "not-a-regime")).toThrow(/Unknown ribbon chapter/);
  });

  it("lands the named inversions on inverted curves and the calm months on upward ones", () => {
    const invertedMarks = ["volcker", "dotcom", "inversion"] as const;
    const upwardMarks = ["moderation", "gfc", "zlb"] as const;
    for (const id of invertedMarks) {
      const next = applyChapter(dataset, id);
      const snapshot = dataset.snapshots[next.index];
      expect(snapshot && isInverted2s10s(snapshot)).toBe(true);
    }
    for (const id of upwardMarks) {
      const next = applyChapter(dataset, id);
      const snapshot = dataset.snapshots[next.index];
      expect(snapshot && isInverted2s10s(snapshot)).toBe(false);
    }
  });

  it("opens on the 2023 inversion unless a real date is requested", () => {
    expect(dataset.snapshots[initialRibbonIndex(dataset, "")]?.date).toBe(DEFAULT_HERO_DATE);
    expect(dataset.snapshots[initialRibbonIndex(dataset, "?prototype=ribbon")]?.date).toBe(
      "2023-07-01",
    );
    expect(dataset.snapshots[initialRibbonIndex(dataset, "?date=1981-06-01")]?.date).toBe(
      "1981-06-01",
    );
    expect(
      dataset.snapshots[initialRibbonIndex(dataset, "?prototype=ribbon&date=2008-11-01")]?.date,
    ).toBe("2008-11-01");
    expect(dataset.snapshots[initialRibbonIndex(dataset, "?date=1999-99-99")]?.date).toBe(
      "2023-07-01",
    );
    expect(DEFAULT_TRAIL_MONTHS).toBe(24);
    expect(isTrailChoice(24)).toBe(true);
    expect(isTrailChoice(7)).toBe(false);
    expect(TRAIL_CHOICES).toEqual([6, 12, 24, 36, 60]);
  });
});
