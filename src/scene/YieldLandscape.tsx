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
import { CAMERA_BLEND, dampToward, type CameraPose } from "./camera";
import { NBER_CONTRACTIONS, contractionIndexSpan } from "../data/nber";
import {
  landscapeShaderLook,
  landscapeTheme,
  srgbHexToLinear,
  yieldRampBytes,
  type LandscapeThemeId,
} from "./landscapeTheme";
import {
  backdropFragmentShader,
  contactShadowFragmentShader,
  landscapeFragmentShader,
  landscapeVertexShader,
  paperFragmentShader,
  plinthFragmentShader,
  uvVertexShader,
  worldVertexShader,
} from "./shaders";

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

function ignoreRaycast() {
  return undefined;
}

function makeRampTexture(theme: LandscapeThemeId): THREE.DataTexture {
  const width = 256;
  const texture = new THREE.DataTexture(yieldRampBytes(theme, width), width, 1);
  texture.magFilter = theme === "editorial" ? THREE.NearestFilter : THREE.LinearFilter;
  texture.minFilter = texture.magFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.NoColorSpace;
  texture.flipY = false;
  texture.needsUpdate = true;
  return texture;
}

function CameraRig({ pose, engageKey }: { pose: CameraPose; engageKey: number }) {
  const camera = useThree((state) => state.camera);
  const controlsRef = useRef<OrbitRig | null>(null);
  const steering = useRef(false);
  const reduceMotion = useRef(false);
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
    const blend = !snapped.current || reduceMotion.current ? 1 : CAMERA_BLEND;
    snapped.current = true;
    camera.position.set(
      dampToward(camera.position.x, pose.position[0], blend),
      dampToward(camera.position.y, pose.position[1], blend),
      dampToward(camera.position.z, pose.position[2], blend),
    );
    controls.target.set(
      dampToward(controls.target.x, pose.target[0], blend),
      dampToward(controls.target.y, pose.target[1], blend),
      dampToward(controls.target.z, pose.target[2], blend),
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
      minPolarAngle={0.02}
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
  geometry.setAttribute("aYield", new THREE.BufferAttribute(surface.yields, 1));
  geometry.setAttribute("aInversion", new THREE.BufferAttribute(surface.inversion, 1));
  geometry.setAttribute("aRidge", new THREE.BufferAttribute(surface.ridges, 1));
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
  theme,
  onHover,
  onSelect,
}: {
  surface: SurfaceMesh;
  dataset: YieldCurveDataset;
  activeIndex: number;
  theme: LandscapeThemeId;
  onHover: (pointer: SurfacePointer | null) => void;
  onSelect: (index: number) => void;
}) {
  const geometry = useMemo(() => terrainGeometry(surface), [surface]);
  const look = useMemo(() => landscapeShaderLook(theme), [theme]);
  const ramp = useMemo(() => makeRampTexture(theme), [theme]);
  const liveRamp = useRef(ramp);
  const uniforms = useMemo(
    () => ({
      uRamp: { value: ramp },
      uActiveX: { value: timeToX(activeIndex, surface.timeCount) },
      uActiveWidth: { value: 0.16 },
      uRampMax: { value: look.rampMax },
      uStudy: { value: look.study },
      uFog: { value: look.fog },
      uAccent: { value: look.accent },
      uSlice: { value: look.slice },
      uInk: { value: look.ink },
      uPaper: { value: look.paper },
      uBrass: { value: look.brass },
      uFogNear: { value: look.fogNear },
      uFogFar: { value: look.fogFar },
      uAmbient: { value: look.ambient },
      uKey: { value: look.key },
      uFill: { value: look.fill },
      uWrap: { value: look.wrap },
      uRelief: { value: look.relief },
      uKeyDir: { value: look.keyDir },
      uFillDir: { value: look.fillDir },
    }),
    [activeIndex, look, ramp, surface.timeCount],
  );
  const hovered = useRef(-1);

  useEffect(() => {
    const previous = liveRamp.current;
    liveRamp.current = ramp;
    if (previous !== ramp) previous.dispose();
  }, [ramp]);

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

function ActiveThread({
  surface,
  index,
  theme,
}: {
  surface: SurfaceMesh;
  index: number;
  theme: LandscapeThemeId;
}) {
  const spec = landscapeTheme(theme);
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
          solid: new THREE.TubeGeometry(curve, points.length * 2, 0.026, 5, false),
          glow: new THREE.TubeGeometry(curve, points.length * 2, 0.064, 5, false),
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

  const haloOpacity = theme === "editorial" ? 0.78 : 0.42;

  return (
    <group>
      {geometry.tubes.map((tube, tubeIndex) => (
        <group key={tubeIndex}>
          <mesh geometry={tube.glow}>
            <meshBasicMaterial
              color={spec.threadHalo}
              transparent
              opacity={haloOpacity}
              toneMapped={false}
              depthWrite={false}
            />
          </mesh>
          <mesh geometry={tube.solid}>
            <meshBasicMaterial color={spec.thread} toneMapped={false} />
          </mesh>
        </group>
      ))}
      {geometry.dots.map((point, dotIndex) => (
        <mesh key={dotIndex} position={point}>
          <sphereGeometry args={[0.04, 8, 8]} />
          <meshBasicMaterial color={spec.thread} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

function GapRails({
  surface,
  knots,
  theme,
}: {
  surface: SurfaceMesh;
  knots: readonly number[];
  theme: LandscapeThemeId;
}) {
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
      <lineBasicMaterial color={landscapeTheme(theme).ink} transparent opacity={0.85} />
    </lineSegments>
  );
}

function Scaffold({ surface, theme }: { surface: SurfaceMesh; theme: LandscapeThemeId }) {
  const spec = landscapeTheme(theme);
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
        <lineBasicMaterial color={spec.scaffold} transparent opacity={spec.scaffoldOpacity} />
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
              color={spec.axis}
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
              color={spec.axis}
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

function SceneTone({ clear }: { clear: string }) {
  const gl = useThree((state) => state.gl);
  useEffect(() => {
    gl.setClearColor(clear);
  }, [clear, gl]);
  return null;
}

function IntaglioGround() {
  const uniforms = useMemo(
    () => ({
      uNear: { value: srgbHexToLinear("#F6F4EC") },
      uFar: { value: srgbHexToLinear("#EFECE1") },
    }),
    [],
  );
  return (
    <group>
      <mesh position={[0, 11, -26]} renderOrder={-3} raycast={ignoreRaycast}>
        <planeGeometry args={[96, 46]} />
        <shaderMaterial vertexShader={uvVertexShader} fragmentShader={backdropFragmentShader} />
      </mesh>
      <mesh
        position={[0, -0.16, -2]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={-2}
        raycast={ignoreRaycast}
      >
        <planeGeometry args={[84, 58]} />
        <shaderMaterial
          vertexShader={worldVertexShader}
          fragmentShader={paperFragmentShader}
          uniforms={uniforms}
        />
      </mesh>
    </group>
  );
}

function AlabasterPlinth() {
  return (
    <group>
      <mesh position={[0, -0.46, 0]} raycast={ignoreRaycast}>
        <boxGeometry args={[33.6, 0.72, 12.2]} />
        <meshBasicMaterial color="#d5e4db" />
      </mesh>
      <mesh position={[0, -0.09, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={ignoreRaycast}>
        <planeGeometry args={[31.6, 10.6]} />
        <shaderMaterial vertexShader={worldVertexShader} fragmentShader={plinthFragmentShader} />
      </mesh>
      <mesh position={[0, -0.08, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={ignoreRaycast}>
        <planeGeometry args={[30.2, 9.2]} />
        <shaderMaterial
          transparent
          depthWrite={false}
          vertexShader={worldVertexShader}
          fragmentShader={contactShadowFragmentShader}
        />
      </mesh>
    </group>
  );
}

function PlateFrame({ color, inset }: { color: string; inset: number }) {
  const geometry = useMemo(() => {
    const x0 = -SURFACE_LAYOUT.timeSpan / 2 - inset;
    const x1 = SURFACE_LAYOUT.timeSpan / 2 + inset;
    const z0 = -SURFACE_LAYOUT.maturitySpan / 2 - inset;
    const z1 = SURFACE_LAYOUT.maturitySpan / 2 + inset;
    const y = -0.03;
    const positions = [
      x0,
      y,
      z0,
      x1,
      y,
      z0,
      x1,
      y,
      z0,
      x1,
      y,
      z1,
      x1,
      y,
      z1,
      x0,
      y,
      z1,
      x0,
      y,
      z1,
      x0,
      y,
      z0,
    ];
    const buffer = new THREE.BufferGeometry();
    buffer.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    return buffer;
  }, [inset]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <lineSegments geometry={geometry} raycast={ignoreRaycast}>
      <lineBasicMaterial color={color} />
    </lineSegments>
  );
}

export interface ComparisonThread {
  index: number;
  color: string;
}

function ReferenceThreads({
  surface,
  threads,
}: {
  surface: SurfaceMesh;
  threads: readonly ComparisonThread[];
}) {
  const geometry = useMemo(() => {
    return threads.map((thread, threadIndex) => {
      const lift = 0.05 + threadIndex * 0.025;
      const runs: THREE.Vector3[][] = [];
      let current: THREE.Vector3[] = [];
      for (let maturity = 0; maturity < surface.maturityCount; maturity += 1) {
        const vertex = thread.index * surface.maturityCount + maturity;
        if (surface.present[vertex] !== 1) {
          if (current.length > 0) runs.push(current);
          current = [];
          continue;
        }
        const point = threadPoint(surface, vertex);
        point.y += lift;
        current.push(point);
      }
      if (current.length > 0) runs.push(current);
      const tubes = runs
        .filter((points) => points.length >= 2)
        .map((points) => {
          const curve = new THREE.CatmullRomCurve3(points, false, "catmullrom", 0.05);
          return new THREE.TubeGeometry(curve, Math.max(points.length * 2, 2), 0.012, 4, false);
        });
      const dots = runs
        .filter((points) => points.length === 1)
        .map((points) => points[0])
        .filter((point): point is THREE.Vector3 => point !== undefined);
      return { color: thread.color, tubes, dots };
    });
  }, [surface, threads]);

  useEffect(
    () => () => {
      for (const thread of geometry) {
        for (const tube of thread.tubes) tube.dispose();
      }
    },
    [geometry],
  );

  return (
    <group>
      {geometry.map((thread, threadIndex) => (
        <group key={`${thread.color}-${threadIndex}`}>
          {thread.tubes.map((tube, tubeIndex) => (
            <mesh key={tubeIndex} geometry={tube} renderOrder={2}>
              <meshBasicMaterial color={thread.color} toneMapped={false} />
            </mesh>
          ))}
          {thread.dots.map((point, dotIndex) => (
            <mesh key={dotIndex} position={point} renderOrder={2}>
              <sphereGeometry args={[0.035, 8, 8]} />
              <meshBasicMaterial color={thread.color} toneMapped={false} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

function RecessionBands({ surface, visible }: { surface: SurfaceMesh; visible: boolean }) {
  const bands = useMemo(() => {
    if (!visible) return [];
    return NBER_CONTRACTIONS.flatMap((contraction) => {
      const span = contractionIndexSpan(surface.dates, contraction);
      if (!span) return [];
      const x0 = timeToX(span.start, surface.timeCount);
      const x1 = timeToX(span.end, surface.timeCount);
      const width = Math.max(Math.abs(x1 - x0), 0.12);
      return [{ id: contraction.id, x: (x0 + x1) / 2, width }];
    });
  }, [surface, visible]);

  if (!visible || bands.length === 0) return null;
  const depth = SURFACE_LAYOUT.maturitySpan + 1.15;
  const frontZ = -SURFACE_LAYOUT.maturitySpan / 2 - 0.22;
  return (
    <group>
      {bands.map((band) => (
        <group key={band.id}>
          <mesh position={[band.x, -0.055, 0]} raycast={ignoreRaycast}>
            <boxGeometry args={[band.width, 0.02, depth]} />
            <meshBasicMaterial
              color="#8AA394"
              transparent
              opacity={0.38}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[band.x, 0.04, frontZ]} raycast={ignoreRaycast}>
            <boxGeometry args={[band.width, 0.07, 0.055]} />
            <meshBasicMaterial
              color="#5C7A6E"
              transparent
              opacity={0.62}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function YieldLandscape({
  dataset,
  index,
  pose,
  engageKey,
  theme,
  comparisons = [],
  showRecessions = false,
  onHover,
  onSelect,
}: {
  dataset: YieldCurveDataset;
  index: number;
  pose: CameraPose;
  engageKey: number;
  theme: LandscapeThemeId;
  comparisons?: readonly ComparisonThread[];
  showRecessions?: boolean;
  onHover: (pointer: SurfacePointer | null) => void;
  onSelect: (index: number) => void;
}) {
  const surface = useMemo(() => surfaceFromDataset(dataset, theme), [dataset, theme]);
  const spec = landscapeTheme(theme);
  return (
    <>
      <SceneTone clear={spec.clear} />
      <CameraRig pose={pose} engageKey={engageKey} />
      {theme === "intaglio" ? <IntaglioGround /> : null}
      {theme === "alabaster" ? <AlabasterPlinth /> : null}
      {theme === "editorial" ? (
        <group>
          <PlateFrame color={spec.ink} inset={0.08} />
          <PlateFrame color={spec.ink} inset={0.36} />
        </group>
      ) : null}
      <RecessionBands surface={surface} visible={showRecessions} />
      <Terrain
        surface={surface}
        dataset={dataset}
        activeIndex={index}
        theme={theme}
        onHover={onHover}
        onSelect={onSelect}
      />
      <ActiveThread surface={surface} index={index} theme={theme} />
      <ReferenceThreads surface={surface} threads={comparisons} />
      <GapRails surface={surface} knots={dataset.maturityMonths} theme={theme} />
      <Scaffold surface={surface} theme={theme} />
    </>
  );
}
