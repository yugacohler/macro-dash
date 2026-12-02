import { Canvas } from "@react-three/fiber";
import { Component, useEffect, useMemo, useState, type ReactNode } from "react";
import * as THREE from "three";
import { Caption } from "./components/Caption";
import { DatasetStatus } from "./components/DatasetStatus";
import { Instrument } from "./components/Instrument";
import type { DatasetMode } from "./data/datasetMode";
import {
  OFFICIAL_PRESETS,
  initialOfficialIndex,
  officialPresetById,
  terrainSample,
} from "./data/officialCurve";
import { indexOfDate } from "./data/syntheticYieldCurve";
import type { YieldCurveDataset } from "./data/types";
import { useYieldDataset } from "./data/useYieldDataset";
import {
  CAMERA_PRESETS,
  PRESET_DATES,
  cameraPose,
  focusPose,
  type CameraPresetId,
} from "./scene/camera";
import { landscapeTheme, type LandscapeThemeId } from "./scene/landscapeTheme";
import { YieldLandscape, type SurfacePointer } from "./scene/YieldLandscape";

interface BoundaryState {
  error: Error | null;
}

function isCameraPreset(value: string): value is CameraPresetId {
  return CAMERA_PRESETS.some((preset) => preset.id === value);
}

class SceneBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="grid h-full place-items-center px-6 text-center">
          <div className="max-w-sm">
            <p className="font-serif text-3xl text-[var(--land-ink)]">WebGL unavailable</p>
            <p className="mt-2 text-sm leading-relaxed text-[var(--land-ink-soft)]">
              The terrain needs WebGL. The cross-section and the tenor readings below still describe
              the selected curve.
            </p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function LandscapeView({ theme }: { theme: LandscapeThemeId }) {
  const series = useYieldDataset();
  if (!series.dataset) {
    return (
      <DatasetStatus
        message={series.error ?? "Loading Treasury par yields"}
        className="text-[var(--land-ink-soft)]"
      />
    );
  }
  return <LandscapeReady dataset={series.dataset} theme={theme} onSelectMode={series.selectMode} />;
}

function LandscapeReady({
  dataset,
  theme,
  onSelectMode,
}: {
  dataset: YieldCurveDataset;
  theme: LandscapeThemeId;
  onSelectMode: (mode: DatasetMode) => void;
}) {
  const synthetic = dataset.isSynthetic;
  const terrain = useMemo(() => terrainSample(dataset), [dataset]);
  const [index, setIndex] = useState(() =>
    synthetic
      ? indexOfDate(dataset, PRESET_DATES.inversion)
      : initialOfficialIndex(dataset, window.location.search),
  );
  const [playing, setPlaying] = useState(false);
  const [preset, setPreset] = useState<string>("overview");
  const surfaceIndex = terrain.surfaceIndex[index] ?? 0;
  const [engageKey, setEngageKey] = useState(0);
  const [pointer, setPointer] = useState<SurfacePointer | null>(null);
  const framedDate = terrain.dataset.snapshots[surfaceIndex]?.date;
  const pose =
    synthetic && isCameraPreset(preset)
      ? cameraPose(preset, terrain.dataset, surfaceIndex)
      : preset === "slice"
        ? cameraPose("slice", terrain.dataset, surfaceIndex)
        : preset === "overview" || !framedDate
          ? cameraPose("overview", terrain.dataset, surfaceIndex)
          : focusPose(terrain.dataset, framedDate);

  useEffect(() => {
    if (!playing) return undefined;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % dataset.snapshots.length);
    }, 55);
    return () => window.clearInterval(timer);
  }, [dataset.snapshots.length, playing]);

  const presets = synthetic
    ? CAMERA_PRESETS
    : [
        { id: "overview", label: "Overview" },
        ...OFFICIAL_PRESETS.map((item) => ({ id: item.id, label: item.label })),
        { id: "slice", label: "Cross-Sectional Slice" },
      ];

  const selectPreset = (next: string) => {
    setPreset(next);
    setEngageKey((value) => value + 1);
    if (synthetic && next === "volcker") {
      setPlaying(false);
      setIndex(indexOfDate(dataset, PRESET_DATES.volcker));
      return;
    }
    if (synthetic && next === "inversion-2022") {
      setPlaying(false);
      setIndex(indexOfDate(dataset, PRESET_DATES.inversion));
      return;
    }
    const official = officialPresetById(next);
    if (official) {
      setPlaying(false);
      setIndex(indexOfDate(dataset, official.date));
    }
  };

  const spec = landscapeTheme(theme);

  return (
    <div
      className="relative h-full overflow-hidden bg-[var(--land-ground)] text-[var(--land-ink)]"
      data-testid="yield-landscape"
      data-theme={theme}
    >
      <div className="absolute inset-0 touch-none">
        <SceneBoundary>
          <Canvas
            className="h-full w-full"
            dpr={[1, 1.75]}
            camera={{ position: [7.2, 13.2, 21.4], fov: 34, near: 0.1, far: 180 }}
            gl={{
              antialias: true,
              alpha: false,
              powerPreference: "high-performance",
              failIfMajorPerformanceCaveat: false,
            }}
            onCreated={({ gl }) => {
              gl.setClearColor(spec.clear);
              gl.outputColorSpace = THREE.SRGBColorSpace;
              gl.toneMapping = THREE.NoToneMapping;
              gl.toneMappingExposure = 1;
            }}
          >
            <YieldLandscape
              dataset={terrain.dataset}
              index={surfaceIndex}
              pose={pose}
              engageKey={engageKey}
              theme={theme}
              onHover={setPointer}
              onSelect={(next) => {
                setPlaying(false);
                setIndex(terrain.snapshotIndex[next] ?? next);
              }}
            />
          </Canvas>
        </SceneBoundary>
      </div>
      {spec.vignette ? (
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: spec.vignette }}
        />
      ) : null}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[5] h-52 bg-gradient-to-b from-[var(--land-ground)] via-[var(--land-ground)]/75 to-transparent md:hidden" />
      <div className="pointer-events-none absolute inset-y-0 left-0 z-[5] hidden w-[34rem] bg-gradient-to-r from-[var(--land-ground)] from-40% via-[var(--land-ground)]/80 to-transparent md:block" />
      {spec.frame > 0 ? (
        <div
          className="pointer-events-none absolute inset-0 z-20"
          style={{ boxShadow: `inset 0 0 0 ${spec.frame}px ${spec.ink}` }}
        />
      ) : null}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-10 p-4 md:p-6">
        <Caption
          synthetic={synthetic}
          samplingNote={terrain.note}
          theme={theme}
          onSelectMode={onSelectMode}
        />
      </header>
      <div className="absolute inset-x-0 bottom-0 z-10">
        <Instrument
          dataset={dataset}
          index={index}
          playing={playing}
          preset={preset}
          presets={presets}
          pointer={pointer}
          theme={theme}
          onIndex={setIndex}
          onPlaying={setPlaying}
          onPreset={selectPreset}
        />
      </div>
    </div>
  );
}
