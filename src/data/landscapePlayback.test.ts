import { describe, expect, it } from "vitest";
import {
  advanceSurfacePlayback,
  landscapePlaybackDelay,
  startSurfacePlayback,
} from "./landscapePlayback";

const columns = [20, 41, 62, 83];

describe("landscape playback", () => {
  it("steps to the next terrain column and never invents an index", () => {
    expect(advanceSurfacePlayback(41, columns)).toEqual({ index: 62, playing: true });
    expect(advanceSurfacePlayback(83, columns)).toEqual({ index: 83, playing: false });
    expect(advanceSurfacePlayback(0, [4])).toEqual({ index: 4, playing: false });
    expect(advanceSurfacePlayback(0, [])).toEqual({ index: 0, playing: false });

    let cursor = 20;
    const seen: number[] = [];
    for (let step = 0; step < 8; step += 1) {
      const next = advanceSurfacePlayback(cursor, columns);
      expect(columns).toContain(next.index);
      seen.push(next.index);
      if (!next.playing) break;
      cursor = next.index;
    }
    expect(seen).toEqual([41, 62, 83, 83]);
  });

  it("moves off a mid-month day onto the following column, so the slice travels", () => {
    expect(advanceSurfacePlayback(21, columns)).toEqual({ index: 62, playing: true });
    expect(advanceSurfacePlayback(50, columns)).toEqual({ index: 83, playing: true });
    expect(advanceSurfacePlayback(90, columns)).toEqual({ index: 83, playing: false });
    expect(advanceSurfacePlayback(21, columns).index).not.toBe(21);
  });

  it("restarts from the first column when play begins on the last one", () => {
    expect(startSurfacePlayback(83, columns)).toEqual({ index: 20, playing: true });
    expect(startSurfacePlayback(100, columns)).toEqual({ index: 20, playing: true });
    expect(startSurfacePlayback(21, columns)).toEqual({ index: 21, playing: true });
    expect(startSurfacePlayback(0, [4])).toEqual({ index: 4, playing: false });
  });

  it("slows the same steps under reduced motion and does not blend frames", () => {
    expect(landscapePlaybackDelay("slow", false)).toBeGreaterThan(
      landscapePlaybackDelay("medium", false),
    );
    expect(landscapePlaybackDelay("medium", false)).toBeGreaterThan(
      landscapePlaybackDelay("fast", false),
    );
    expect(landscapePlaybackDelay("fast", true)).toBeGreaterThanOrEqual(800);
    expect(landscapePlaybackDelay("fast", true)).toBeGreaterThan(
      landscapePlaybackDelay("slow", false),
    );
  });
});
