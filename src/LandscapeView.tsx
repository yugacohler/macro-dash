import { Canvas } from "@react-three/fiber";
import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import { Caption } from "./components/Caption";
import { DatasetStatus } from "./components/DatasetStatus";
import { Instrument } from "./components/Instrument";
import {
  compareDatesFromSearch,
  comparisonStroke,
  dateFromSearch,
  pinDate,
  searchWithExplorer,
  stepCalendarMonths,
  stepSnapshots,
  togglePinned,
  unpinDate,
} from "./data/comparison";
import type { DatasetMode } from "./data/datasetMode";
import {
  DEFAULT_LANDSCAPE_SPEED,
  advanceSurfacePlayback,
  landscapePlaybackDelay,
  startSurfacePlayback,
  type LandscapePlaybackSpeed,
} from "./data/landscapePlayback";
import { initialOfficialIndex, terrainSample } from "./data/officialCurve";
import { indexOfDate } from "./data/syntheticYieldCurve";
import type { YieldCurveDataset } from "./data/types";
import { useYieldDataset } from "./data/useYieldDataset";
import {
  ISOMETRIC_POSE,
  PRESET_DATES,
  flagshipCameraPose,
  type FlagshipCameraId,
} from "./scene/camera";
import { landscapeTheme, type LandscapeThemeId } from "./scene/landscapeTheme";
import { YieldLandscape, type ComparisonThread, type SurfacePointer } from "./scene/YieldLandscape";

interface BoundaryState {
  error: Error | null;
}

type ActiveCamera = Exclude<FlagshipCameraId, "reset">;

function readInitialIndex(dataset: YieldCurveDataset): number {
  const requested = dateFromSearch(window.location.search);
  if (requested) {
    const found = dataset.snapshots.findIndex((snapshot) => snapshot.date === requested);
    if (found >= 0) return found;
  }
  if (dataset.isSynthetic) return indexOfDate(dataset, PRESET_DATES.inversion);
  return initialOfficialIndex(dataset, window.location.search);
}

function readInitialPins(dataset: YieldCurveDataset): string[] {
  return compareDatesFromSearch(window.location.search).filter((date) =>
    dataset.snapshots.some((snapshot) => snapshot.date === date),
  );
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
  return (
    <LandscapeReady
      key={series.dataset.id}
      dataset={series.dataset}
      theme={theme}
      onSelectMode={series.selectMode}
    />
  );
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
  const [index, setIndex] = useState(() => readInitialIndex(dataset));
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<LandscapePlaybackSpeed>(DEFAULT_LANDSCAPE_SPEED);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<ActiveCamera>("isometric");
  const [engageKey, setEngageKey] = useState(0);
  const [pointer, setPointer] = useState<SurfacePointer | null>(null);
  const [pinned, setPinned] = useState<readonly string[]>(() => readInitialPins(dataset));
  const [showRecessions, setShowRecessions] = useState(true);
  const surfaceIndex = terrain.surfaceIndex[index] ?? 0;
  const pose = flagshipCameraPose(cameraPreset, terrain.dataset, surfaceIndex);
  const spec = landscapeTheme(theme);

  const pinnedCurves = useMemo(
    () =>
      pinned.flatMap((date) => {
        const snapshot = dataset.snapshots.find((item) => item.date === date);
        return snapshot ? [snapshot] : [];
      }),
    [dataset, pinned],
  );

  const comparisonThreads = useMemo<ComparisonThread[]>(
    () =>
      pinned.flatMap((date, pinIndex) => {
        const dailyIndex = dataset.snapshots.findIndex((item) => item.date === date);
        if (dailyIndex < 0) return [];
        const column = terrain.surfaceIndex[dailyIndex];
        if (column === undefined) return [];
        return [{ index: column, color: comparisonStroke(pinIndex) }];
      }),
    [dataset, pinned, terrain.surfaceIndex],
  );

  const indexRef = useRef(index);
  const columnsRef = useRef(terrain.snapshotIndex);

  useEffect(() => {
    indexRef.current = index;
    columnsRef.current = terrain.snapshotIndex;
  }, [index, terrain.snapshotIndex]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReducedMotion(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    if (!playing) return undefined;
    const delay = landscapePlaybackDelay(speed, reducedMotion);
    const timer = window.setInterval(() => {
      const next = advanceSurfacePlayback(indexRef.current, columnsRef.current);
      indexRef.current = next.index;
      setIndex(next.index);
      if (!next.playing) setPlaying(false);
    }, delay);
    return () => window.clearInterval(timer);
  }, [playing, reducedMotion, speed]);

  const togglePlay = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    const started = startSurfacePlayback(index, terrain.snapshotIndex);
    setIndex(started.index);
    setPlaying(started.playing);
  };

  useEffect(() => {
    const date = dataset.snapshots[index]?.date;
    if (!date) return;
    const next = searchWithExplorer(window.location.search, { date, compare: pinned });
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    const target = `${window.location.pathname}${next}${window.location.hash}`;
    if (current !== target) window.history.replaceState({}, "", target);
  }, [dataset, index, pinned]);

  useEffect(() => {
    const onPop = () => {
      const search = window.location.search;
      const requested = dateFromSearch(search);
      if (requested) {
        const found = dataset.snapshots.findIndex((snapshot) => snapshot.date === requested);
        if (found >= 0) setIndex(found);
      }
      setPinned(
        compareDatesFromSearch(search).filter((date) =>
          dataset.snapshots.some((snapshot) => snapshot.date === date),
        ),
      );
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [dataset]);

  useEffect(() => {
    const dates = dataset.snapshots.map((snapshot) => snapshot.date);
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      if (target instanceof HTMLInputElement && target.type !== "range") return;
      if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return;
      if (target instanceof HTMLElement && target.isContentEditable) return;

      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        event.stopPropagation();
        const direction = event.key === "ArrowRight" ? 1 : -1;
        setPlaying(false);
        setIndex((current) =>
          event.shiftKey
            ? stepCalendarMonths(dates, current, direction * (synthetic ? 12 : 1))
            : stepSnapshots(dates.length, current, direction),
        );
        return;
      }
      if (event.repeat) return;
      if (event.key === " " || event.code === "Space") {
        event.preventDefault();
        event.stopPropagation();
        if (playing) {
          setPlaying(false);
          return;
        }
        const started = startSurfacePlayback(index, terrain.snapshotIndex);
        setIndex(started.index);
        setPlaying(started.playing);
        return;
      }
      if (event.key === "c" || event.key === "C") {
        event.preventDefault();
        event.stopPropagation();
        const date = dates[index];
        if (!date) return;
        setPinned((current) => togglePinned(current, date));
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [dataset, index, playing, synthetic, terrain.snapshotIndex]);

  const selectCamera = (next: FlagshipCameraId) => {
    setCameraPreset(next === "reset" ? "isometric" : next);
    setEngageKey((value) => value + 1);
  };

  return (
    <div
      className="relative flex h-full min-h-0 flex-col overflow-hidden bg-[var(--land-ground)] text-[var(--land-ink)] md:block"
      data-testid="yield-landscape"
      data-theme={theme}
      data-camera={cameraPreset}
    >
      <header
        data-testid="landscape-header"
        className="relative z-20 shrink-0 border-b border-[var(--land-line)] bg-[var(--land-ground)] px-4 pb-3 pt-3 md:pointer-events-none md:absolute md:inset-x-0 md:top-0 md:z-10 md:border-0 md:bg-transparent md:p-6"
      >
        <Caption
          synthetic={synthetic}
          samplingNote={terrain.note}
          theme={theme}
          onSelectMode={onSelectMode}
        />
      </header>
      <div
        data-testid="landscape-stage"
        className="relative z-0 min-h-[120px] flex-1 basis-0 md:absolute md:inset-0 md:min-h-0"
      >
        <div className="absolute inset-0 touch-none">
          <SceneBoundary>
            <Canvas
              className="h-full w-full"
              dpr={[1, 1.75]}
              camera={{ position: ISOMETRIC_POSE.position, fov: 34, near: 0.1, far: 180 }}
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
                comparisons={comparisonThreads}
                showRecessions={!synthetic && showRecessions}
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
        <div className="pointer-events-none absolute inset-y-0 left-0 z-[5] hidden w-[34rem] bg-gradient-to-r from-[var(--land-ground)] from-40% via-[var(--land-ground)]/80 to-transparent md:block" />
        {spec.frame > 0 ? (
          <div
            className="pointer-events-none absolute inset-0 z-20"
            style={{ boxShadow: `inset 0 0 0 ${spec.frame}px ${spec.ink}` }}
          />
        ) : null}
      </div>
      <div
        data-testid="instrument-scroll"
        className="relative z-30 min-h-0 overflow-y-auto max-md:max-h-[56%] md:absolute md:inset-x-0 md:bottom-0 md:max-h-[52vh]"
      >
        <Instrument
          dataset={dataset}
          index={index}
          playing={playing}
          speed={speed}
          cameraPreset={cameraPreset}
          pointer={pointer}
          theme={theme}
          pinned={pinnedCurves}
          showRecessions={showRecessions}
          onIndex={(next) => {
            setPlaying(false);
            setIndex(next);
          }}
          onPlaying={(next) => {
            if (next) togglePlay();
            else setPlaying(false);
          }}
          onSpeed={setSpeed}
          onCamera={selectCamera}
          onPin={(date) => setPinned((current) => pinDate(current, date))}
          onUnpin={(date) => setPinned((current) => unpinDate(current, date))}
          onToggleActive={() => {
            const date = dataset.snapshots[index]?.date;
            if (!date) return;
            setPinned((current) => togglePinned(current, date));
          }}
          onToggleRecessions={() => setShowRecessions((current) => !current)}
        />
      </div>
    </div>
  );
}
