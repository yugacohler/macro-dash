import { OrbitControls, Text } from "@react-three/drei";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import plexFont from "@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff?url";
import type { YieldCurveDataset, YieldSourceType } from "../data/types";
import {
  SURFACE_LAYOUT,
  maturityToZ,
  surfaceFromDataset,
  timeToX,
  type SurfaceMesh,
} from "../data/surface";
import type { CameraPose } from "./camera";
import { landscapeFragmentShader, landscapeVertexShader } from "./shaders";

export interface SurfacePointer {
  date: string;
  maturityMonths: number;
  yieldPct: number;
  sourceType: YieldSourceType;
}

interface OrbitRig {
  target: THREE.Vector3;
  update: () => void;
}

const DECADES = ["1980-01-01", "1990-01-01", "2000-01-01", "2010-01-01", "2020-01-01"] as const;

function indexForLabel(dates: readonly string[], date: string): number {
  const exact = dates.indexOf(date);
  if (exact >= 0) return exact;
  const year = date.slice(0, 4);
  return dates.findIndex((item) => item.startsWith(year));
}
const TENOR_LABELS: readonly { months: number; label: string }[] = [
  { months: 3, label: "3M" },
  { months: 24, label: "2Y" },
  { months: 120, label: "10Y" },
  { months: 360, label: "30Y" },
];

function CameraRig({ pose, engageKey }: { pose: CameraPose; engageKey: number }) {
  const camera = useThree((state) => state.camera);
  const controlsRef = useRef<OrbitRig | null>(null);
  const steering = useRef(false);
  const reduceMotion = useRef(false);
  const goalPosition = useRef(new THREE.Vector3());
  const goalTarget = useRef(new THREE.Vector3());
  const snapped = useRef(false);

  useEffect(() => {
    reduceMotion.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  useEffect(() => {
    steering.current = false;
  }, [engageKey]);

  useFrame(() => {
    const controls = controlsRef.current;
    if (!controls || steering.current) return;
    const blend = !snapped.current || reduceMotion.current ? 1 : 0.085;
    snapped.current = true;
    camera.position.lerp(
      goalPosition.current.set(pose.position[0], pose.position[1], pose.position[2]),
      blend,
    );
    controls.target.lerp(
      goalTarget.current.set(pose.target[0], pose.target[1], pose.target[2]),
      blend,
    );
    camera.lookAt(controls.target);
  });

  return (
    <OrbitControls
      ref={(instance) => {
        controlsRef.current = instance;
      }}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={3.2}
      maxDistance={64}
      minPolarAngle={0.2}
      maxPolarAngle={Math.PI / 2.05}
      onStart={() => {
        steering.current = true;
      }}
    />
  );
}

function terrainGeometry(surface: SurfaceMesh): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(surface.positions, 3));
  geometry.setAttribute("aColor", new THREE.BufferAttribute(surface.colors, 3));
  geometry.setAttribute("aYield", new THREE.BufferAttribute(surface.yields, 1));
  geometry.setAttribute("aInversion", new THREE.BufferAttribute(surface.inversion, 1));
  geometry.setIndex(new THREE.BufferAttribute(surface.indices, 1));
  geometry.computeVertexNormals();
  return geometry;
}

function vertexFromEvent(
  event: {
    face?: { a: number; b: number; c: number } | null;
    object: THREE.Object3D;
    point: THREE.Vector3;
  },
  surface: SurfaceMesh,
): number | null {
  const face = event.face;
  if (!face) return null;
  const local = event.object.worldToLocal(event.point.clone());
  let best = face.a;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const id of [face.a, face.b, face.c]) {
    const dx = (surface.positions[id * 3] ?? 0) - local.x;
    const dy = (surface.positions[id * 3 + 1] ?? 0) - local.y;
    const dz = (surface.positions[id * 3 + 2] ?? 0) - local.z;
    const distance = dx * dx + dy * dy + dz * dz;
    if (distance < bestDistance) {
      best = id;
      bestDistance = distance;
    }
  }
  return best;
}

function pointerFromVertex(
  surface: SurfaceMesh,
  dataset: YieldCurveDataset,
  vertex: number,
): SurfacePointer | null {
  const timeIndex = Math.floor(vertex / surface.maturityCount);
  const maturityIndex = vertex % surface.maturityCount;
  const date = surface.dates[timeIndex];
  const maturityMonths = surface.maturityMonths[maturityIndex];
  const yieldPct = surface.yields[vertex];
  if (!date || maturityMonths === undefined || yieldPct === undefined) return null;
  const curve = dataset.snapshots[timeIndex];
  const exact = curve?.observations.find(
    (observation) => observation.maturityMonths === maturityMonths,
  );
  return {
    date,
    maturityMonths,
    yieldPct,
    sourceType: exact?.sourceType ?? "interpolated",
  };
}

function Terrain({
  surface,
  dataset,
  activeIndex,
  onHover,
  onSelect,
}: {
  surface: SurfaceMesh;
  dataset: YieldCurveDataset;
  activeIndex: number;
  onHover: (pointer: SurfacePointer | null) => void;
  onSelect: (index: number) => void;
}) {
  const geometry = useMemo(() => terrainGeometry(surface), [surface]);
  const uniforms = useMemo(
    () => ({
      uActiveX: { value: timeToX(activeIndex, surface.timeCount) },
      uActiveWidth: { value: 0.16 },
    }),
    [activeIndex, surface.timeCount],
  );
  const hovered = useRef(-1);

  useEffect(() => () => geometry.dispose(), [geometry]);

  const publish = (event: ThreeEvent<PointerEvent>) => {
    const vertex = vertexFromEvent(event, surface);
    if (vertex === null || vertex === hovered.current) return;
    hovered.current = vertex;
    onHover(pointerFromVertex(surface, dataset, vertex));
  };

  return (
    <mesh
      geometry={geometry}
      onPointerMove={publish}
      onPointerOut={() => {
        hovered.current = -1;
        onHover(null);
      }}
      onClick={(event) => {
        event.stopPropagation();
        const vertex = vertexFromEvent(event, surface);
        if (vertex === null) return;
        onSelect(Math.floor(vertex / surface.maturityCount));
      }}
    >
      <shaderMaterial
        vertexShader={landscapeVertexShader}
        fragmentShader={landscapeFragmentShader}
        uniforms={uniforms}
      />
    </mesh>
  );
}

function threadPoint(surface: SurfaceMesh, vertex: number): THREE.Vector3 {
  return new THREE.Vector3(
    surface.positions[vertex * 3] ?? 0,
    (surface.positions[vertex * 3 + 1] ?? 0) + 0.045,
    surface.positions[vertex * 3 + 2] ?? 0,
  );
}

function ActiveThread({ surface, index }: { surface: SurfaceMesh; index: number }) {
  const geometry = useMemo(() => {
    const runs: THREE.Vector3[][] = [];
    let current: THREE.Vector3[] = [];
    for (let maturity = 0; maturity < surface.maturityCount; maturity += 1) {
      const vertex = index * surface.maturityCount + maturity;
      if (surface.present[vertex] !== 1) {
        if (current.length > 0) runs.push(current);
        current = [];
        continue;
      }
      current.push(threadPoint(surface, vertex));
    }
    if (current.length > 0) runs.push(current);
    const tubes = runs
      .filter((points) => points.length >= 2)
      .map((points) => {
        const curve = new THREE.CatmullRomCurve3(points, false, "catmullrom", 0.18);
        return {
          solid: new THREE.TubeGeometry(curve, points.length * 2, 0.02, 5, false),
          glow: new THREE.TubeGeometry(curve, points.length * 2, 0.055, 5, false),
        };
      });
    const dots = runs
      .filter((points) => points.length === 1)
      .map((points) => points[0])
      .filter((point): point is THREE.Vector3 => point !== undefined);
    return { tubes, dots };
  }, [surface, index]);

  useEffect(
    () => () => {
      for (const tube of geometry.tubes) {
        tube.solid.dispose();
        tube.glow.dispose();
      }
    },
    [geometry],
  );

  return (
    <group>
      {geometry.tubes.map((tube, tubeIndex) => (
        <group key={tubeIndex}>
          <mesh geometry={tube.glow}>
            <meshBasicMaterial
              color="#f7f3ea"
              transparent
              opacity={0.28}
              toneMapped={false}
              depthWrite={false}
            />
          </mesh>
          <mesh geometry={tube.solid}>
            <meshBasicMaterial color="#f7f3ea" toneMapped={false} />
          </mesh>
        </group>
      ))}
      {geometry.dots.map((point, dotIndex) => (
        <mesh key={dotIndex} position={point}>
          <sphereGeometry args={[0.035, 8, 8]} />
          <meshBasicMaterial color="#f7f3ea" toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

function GapRails({ surface, knots }: { surface: SurfaceMesh; knots: readonly number[] }) {
  const geometry = useMemo(() => {
    if (!surface.present.some((value) => value === 0)) return null;
    const { timeCount, maturityCount, present, positions, maturityMonths } = surface;
    const isKnot = maturityMonths.map((months) =>
      knots.some((knot) => Math.abs(knot - months) < 1e-6),
    );
    const at = (time: number, maturity: number) => present[time * maturityCount + maturity] === 1;
    const quad = (time: number, maturity: number) =>
      time + 1 < timeCount &&
      maturity + 1 < maturityCount &&
      at(time, maturity) &&
      at(time, maturity + 1) &&
      at(time + 1, maturity) &&
      at(time + 1, maturity + 1);
    const orphan = (time: number, maturity: number) => {
      if (!at(time, maturity) || !isKnot[maturity]) return false;
      const left = maturity > 0 && quad(time, maturity - 1);
      const right = quad(time, maturity);
      return !left && !right;
    };
    const coords: number[] = [];
    for (let maturity = 0; maturity < maturityCount; maturity += 1) {
      if (!isKnot[maturity]) continue;
      for (let time = 0; time < timeCount - 1; time += 1) {
        if (!orphan(time, maturity) || !orphan(time + 1, maturity)) continue;
        const left = (time * maturityCount + maturity) * 3;
        const right = ((time + 1) * maturityCount + maturity) * 3;
        coords.push(
          positions[left] ?? 0,
          (positions[left + 1] ?? 0) + 0.03,
          positions[left + 2] ?? 0,
          positions[right] ?? 0,
          (positions[right + 1] ?? 0) + 0.03,
          positions[right + 2] ?? 0,
        );
      }
    }
    if (coords.length === 0) return null;
    const rails = new THREE.BufferGeometry();
    rails.setAttribute("position", new THREE.Float32BufferAttribute(coords, 3));
    return rails;
  }, [knots, surface]);

  useEffect(() => () => geometry?.dispose(), [geometry]);
  if (!geometry) return null;
  return (
    <lineSegments geometry={geometry}>
      <lineBasicMaterial color="#f4f0e6" transparent opacity={0.9} />
    </lineSegments>
  );
}

function Scaffold({ surface }: { surface: SurfaceMesh }) {
  const rails = useMemo(() => {
    const z0 = -SURFACE_LAYOUT.maturitySpan / 2;
    const z1 = SURFACE_LAYOUT.maturitySpan / 2;
    const x0 = timeToX(0, surface.timeCount);
    const x1 = timeToX(surface.timeCount - 1, surface.timeCount);
    const y = -0.04;
    const positions: number[] = [
      x0,
      y,
      z0,
      x1,
      y,
      z0,
      x0,
      y,
      z1,
      x1,
      y,
      z1,
      x0,
      y,
      z0,
      x0,
      y,
      z1,
      x1,
      y,
      z0,
      x1,
      y,
      z1,
    ];
    for (const date of DECADES) {
      const decadeIndex = indexForLabel(surface.dates, date);
      if (decadeIndex < 0) continue;
      const x = timeToX(decadeIndex, surface.timeCount);
      positions.push(x, y, z0, x, y, z1);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    return geometry;
  }, [surface]);

  useEffect(() => () => rails.dispose(), [rails]);

  const labelX = timeToX(surface.timeCount - 1, surface.timeCount) + 0.85;
  const decadeZ = SURFACE_LAYOUT.maturitySpan / 2 + 0.62;
  const minMonths = surface.maturityMonths[0] ?? 3;
  const maxMonths = surface.maturityMonths[surface.maturityMonths.length - 1] ?? 360;

  return (
    <group>
      <lineSegments geometry={rails}>
        <lineBasicMaterial color="#8a847a" transparent opacity={0.35} />
      </lineSegments>
      <Suspense fallback={null}>
        {DECADES.map((date) => {
          const decadeIndex = indexForLabel(surface.dates, date);
          if (decadeIndex < 0) return null;
          return (
            <Text
              key={date}
              font={plexFont}
              characters="0123456789"
              position={[timeToX(decadeIndex, surface.timeCount), -0.18, decadeZ]}
              fontSize={0.26}
              color="#b7b1a6"
              anchorX="center"
              anchorY="top"
            >
              {date.slice(0, 4)}
            </Text>
          );
        })}
        {(minMonths < 2 ? [{ months: 1, label: "1M" }, ...TENOR_LABELS] : TENOR_LABELS).map(
          (tenor) => (
            <Text
              key={tenor.label}
              font={plexFont}
              characters="0123456789MY"
              position={[labelX, 0.02, maturityToZ(tenor.months, minMonths, maxMonths)]}
              fontSize={0.22}
              color="#b7b1a6"
              anchorX="left"
              anchorY="middle"
            >
              {tenor.label}
            </Text>
          ),
        )}
      </Suspense>
    </group>
  );
}

export function YieldLandscape({
  dataset,
  index,
  pose,
  engageKey,
  onHover,
  onSelect,
}: {
  dataset: YieldCurveDataset;
  index: number;
  pose: CameraPose;
  engageKey: number;
  onHover: (pointer: SurfacePointer | null) => void;
  onSelect: (index: number) => void;
}) {
  const surface = useMemo(() => surfaceFromDataset(dataset), [dataset]);
  return (
    <>
      <CameraRig pose={pose} engageKey={engageKey} />
      <Terrain
        surface={surface}
        dataset={dataset}
        activeIndex={index}
        onHover={onHover}
        onSelect={onSelect}
      />
      <ActiveThread surface={surface} index={index} />
      <GapRails surface={surface} knots={dataset.maturityMonths} />
      <Scaffold surface={surface} />
    </>
  );
}
