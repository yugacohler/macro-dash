import { Canvas } from "@react-three/fiber";
import { Component, useEffect, useMemo, useState, type ReactNode } from "react";
import * as THREE from "three";
import { Caption } from "./components/Caption";
import { Instrument } from "./components/Instrument";
import { PrototypeSwitcher } from "./prototypes/PrototypeSwitcher";
import { buildSyntheticYieldCurve, indexOfDate } from "./data/syntheticYieldCurve";
import { PRESET_DATES, cameraPose, type CameraPresetId } from "./scene/camera";
import { YieldLandscape, type SurfacePointer } from "./scene/YieldLandscape";

interface BoundaryState {
  error: Error | null;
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
            <p className="font-serif text-3xl text-[#f4f0e6]">WebGL unavailable</p>
            <p className="mt-2 text-sm leading-relaxed text-[#b7b1a6]">
              The terrain needs WebGL. The cross-section and the tenor readings below still describe
              this synthetic scenario.
            </p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function App() {
  const dataset = useMemo(() => buildSyntheticYieldCurve(), []);
  const [index, setIndex] = useState(() => indexOfDate(dataset, PRESET_DATES.inversion));
  const [playing, setPlaying] = useState(false);
  const [preset, setPreset] = useState<CameraPresetId>("overview");
  const [engageKey, setEngageKey] = useState(0);
  const [pointer, setPointer] = useState<SurfacePointer | null>(null);
  const pose = cameraPose(preset, dataset, index);

  useEffect(() => {
    if (!playing) return undefined;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % dataset.snapshots.length);
    }, 55);
    return () => window.clearInterval(timer);
  }, [dataset.snapshots.length, playing]);

  const selectPreset = (next: CameraPresetId) => {
    setPreset(next);
    setEngageKey((value) => value + 1);
    if (next === "volcker") {
      setPlaying(false);
      setIndex(indexOfDate(dataset, PRESET_DATES.volcker));
    } else if (next === "inversion-2022") {
      setPlaying(false);
      setIndex(indexOfDate(dataset, PRESET_DATES.inversion));
    }
  };

  return (
    <div
      data-prototype="landscape"
      className="relative h-dvh overflow-hidden bg-[#07080d] text-[#e7e2d8]"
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
              gl.setClearColor("#07080d");
              gl.outputColorSpace = THREE.SRGBColorSpace;
              gl.toneMapping = THREE.ACESFilmicToneMapping;
              gl.toneMappingExposure = 1.15;
            }}
          >
            <YieldLandscape
              dataset={dataset}
              index={index}
              pose={pose}
              engageKey={engageKey}
              onHover={setPointer}
              onSelect={(next) => {
                setPlaying(false);
                setIndex(next);
              }}
            />
          </Canvas>
        </SceneBoundary>
      </div>
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_50%,rgba(7,8,13,0.55)_100%)]" />
      <div className="pointer-events-none absolute inset-y-0 left-0 z-[5] hidden w-[34rem] bg-gradient-to-r from-[#07080d] via-[#07080d]/80 to-transparent md:block" />
      <header className="pointer-events-none absolute inset-x-0 top-0 z-10 p-4 md:p-6">
        <div className="pointer-events-auto mb-3 flex justify-end md:absolute md:right-6 md:top-6 md:mb-0">
          <PrototypeSwitcher current="landscape" />
        </div>
        <Caption />
      </header>
      <div className="absolute inset-x-0 bottom-0 z-10">
        <Instrument
          dataset={dataset}
          index={index}
          playing={playing}
          preset={preset}
          pointer={pointer}
          onIndex={setIndex}
          onPlaying={setPlaying}
          onPreset={selectPreset}
        />
      </div>
    </div>
  );
}
