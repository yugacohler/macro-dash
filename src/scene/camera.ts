import type { YieldCurveDataset } from "../data/types";
import { indexOfDate } from "../data/syntheticYieldCurve";
import { observationAt, requireYield } from "../data/curveMath";
import { timeToX, yieldToY } from "../data/surface";

export const CAMERA_PRESETS = [
  { id: "overview", label: "Overview" },
  { id: "volcker", label: "Volcker Peak" },
  { id: "inversion-2022", label: "2022–2024 Inversion" },
  { id: "slice", label: "Cross-Sectional Slice" },
] as const;

export type CameraPresetId = (typeof CAMERA_PRESETS)[number]["id"];

export const PRESET_DATES = {
  volcker: "1981-06-01",
  inversion: "2023-07-01",
} as const;

export interface CameraPose {
  position: [number, number, number];
  target: [number, number, number];
}

function dateX(dataset: YieldCurveDataset, date: string): number {
  return timeToX(indexOfDate(dataset, date), dataset.snapshots.length);
}

export function cameraPose(
  preset: CameraPresetId,
  dataset: YieldCurveDataset,
  activeIndex: number,
): CameraPose {
  const count = dataset.snapshots.length;
  const active = dataset.snapshots[activeIndex] ?? dataset.snapshots[0];
  if (!active) throw new Error("Cannot frame an empty dataset");
  const activeX = timeToX(activeIndex, count);

  switch (preset) {
    case "overview":
      return { position: [7.2, 13.2, 21.4], target: [-2.2, 2.35, -0.4] };
    case "volcker": {
      const x = dateX(dataset, PRESET_DATES.volcker);
      const peak = yieldToY(
        requireYield(dataset.snapshots[indexOfDate(dataset, PRESET_DATES.volcker)]!, 3),
      );
      return { position: [x + 6.4, peak * 0.72, 5.6], target: [x, peak * 0.58, -0.2] };
    }
    case "inversion-2022": {
      const x = dateX(dataset, PRESET_DATES.inversion);
      return { position: [x + 5.1, 3.6, 5.8], target: [x, yieldToY(4.2), -0.6] };
    }
    case "slice": {
      const peak = Math.max(...active.observations.map((observation) => observation.yieldPct));
      const height = yieldToY(peak);
      return {
        position: [activeX + 9.4, Math.max(height * 0.55, 2.4), 0.15],
        target: [activeX, height * 0.42, 0],
      };
    }
    default: {
      const exhaustive: never = preset;
      return exhaustive;
    }
  }
}

/**
 * Flagship camera. Isometric, Front Curve, and Topographic are poses.
 * Reset is the same pose as Isometric; the view bumps the damping so an
 * orbited camera flies home. Front Curve frames the active terrain column
 * from far enough back that the maturity width and the yield scale fit.
 */
export const FLAGSHIP_CAMERA_CONTROLS = [
  { id: "isometric", label: "Isometric" },
  { id: "front", label: "Front Curve" },
  { id: "topographic", label: "Topographic" },
  { id: "reset", label: "Reset" },
] as const;

export type FlagshipCameraId = (typeof FLAGSHIP_CAMERA_CONTROLS)[number]["id"];

/** Per-frame blend while a preset eases in. 1 snaps. Orbit damping is separate. */
export const CAMERA_BLEND = 0.085;

export function dampToward(current: number, goal: number, blend: number): number {
  return current + (goal - current) * blend;
}

/**
 * Three-quarter view. The stage is the region above the instrument, so the
 * mass is framed into that shorter canvas, right of the placard.
 */
export const ISOMETRIC_POSE: CameraPose = {
  position: [-11.2, 11.4, 16.8],
  target: [2.0, 1.85, -0.15],
};

const TOPOGRAPHIC_POSE: CameraPose = {
  position: [0, 28, 2.2],
  target: [0, 0, 0],
};

export function flagshipCameraPose(
  preset: FlagshipCameraId,
  dataset: YieldCurveDataset,
  activeIndex: number,
): CameraPose {
  switch (preset) {
    case "isometric":
    case "reset":
      return ISOMETRIC_POSE;
    case "topographic":
      return TOPOGRAPHIC_POSE;
    case "front": {
      const count = dataset.snapshots.length;
      const index = Math.min(Math.max(activeIndex, 0), Math.max(count - 1, 0));
      const active = dataset.snapshots[index] ?? dataset.snapshots[0];
      if (!active || count === 0) return ISOMETRIC_POSE;
      const x = timeToX(index, count);
      const peak = Math.max(0, ...active.observations.map((observation) => observation.yieldPct));
      const height = yieldToY(peak);
      const aim = Math.max(yieldToY(5), height * 0.55);
      return {
        position: [x + 22, aim + 2.4, 0.5],
        target: [x, aim, 0],
      };
    }
    default: {
      const exhaustive: never = preset;
      return exhaustive;
    }
  }
}

/** Frame one business day on a terrain that may not include the synthetic Volcker ridge. */
export function focusPose(dataset: YieldCurveDataset, date: string): CameraPose {
  const count = dataset.snapshots.length;
  const dateIndex = indexOfDate(dataset, date);
  const x = timeToX(dateIndex, count);
  const snapshot = dataset.snapshots[dateIndex];
  const tenYear = snapshot ? observationAt(snapshot, 120)?.yieldPct : undefined;
  const height = yieldToY(tenYear ?? 4);
  return {
    position: [x + 5.8, height + 2.8, 6.8],
    target: [x, height * 0.72, -0.15],
  };
}
