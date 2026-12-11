import { Billboard, Text } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import plexFont from "@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff?url";
import { SURFACE_LAYOUT, timeToX, yieldToY } from "../data/surface";
import type { YieldCurveDataset } from "../data/types";
import { landscapeTheme, type LandscapeThemeId } from "./landscapeTheme";
import {
  dateAxisRule,
  dateAxisTitle,
  maturityAxisRule,
  maturityAxisTitle,
  maxObservedYield,
  tenorAxisLabels,
  yearAxisLabels,
  yieldAxisAnchor,
  yieldAxisTicks,
  yieldAxisTitle,
  yieldStaffTop,
  yieldTickLayout,
} from "./axisGuide";

const GLYPHS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ% ";
const viewDirection = new THREE.Vector3();
const home = new THREE.Vector3();

function directChild(root: THREE.Object3D, name: string): THREE.Object3D | undefined {
  for (const child of root.children) {
    if (child.name === name) return child;
  }
  return undefined;
}

function placeLabel(
  root: THREE.Object3D,
  name: string,
  x: number,
  y: number,
  z: number,
  fontSize: number,
  pixels: number,
  camera: THREE.PerspectiveCamera,
  viewportHeight: number,
) {
  const object = directChild(root, name);
  if (!object) return;
  object.visible = true;
  object.position.set(x, y, z);
  object.updateWorldMatrix(true, false);
  const distance = Math.max(camera.position.distanceTo(object.getWorldPosition(home)), 0.5);
  const worldHeight = 2 * Math.tan((camera.fov * Math.PI) / 360) * distance;
  const heightScale = Math.min(1, Math.max(viewportHeight, 1) / 420);
  const floor = viewportHeight < 300 ? 8 : 11;
  const fitted = Math.max(floor, Math.round(pixels * heightScale));
  const worldSize = (fitted / Math.max(viewportHeight, 1)) * worldHeight;
  object.scale.setScalar(worldSize / fontSize);
}

function ignoreRaycast() {
  return undefined;
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  const span = edge1 - edge0 || 1;
  const t = Math.min(1, Math.max(0, (value - edge0) / span));
  return t * t * (3 - 2 * t);
}

function AxisText({
  children,
  color,
  halo,
  size,
}: {
  children: string;
  color: string;
  halo: string;
  size: number;
}) {
  return (
    <Billboard>
      <Text
        font={plexFont}
        characters={GLYPHS}
        fontSize={size}
        color={color}
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.06}
        outlineColor={halo}
        outlineOpacity={1}
        depthOffset={-12}
        raycast={ignoreRaycast}
        frustumCulled={false}
      >
        {children}
      </Text>
    </Billboard>
  );
}

function PlacedText({
  name,
  point,
  color,
  halo,
  size,
}: {
  name: string;
  point: { text: string; x: number; y: number; z: number };
  color: string;
  halo: string;
  size: number;
}) {
  return (
    <group name={name} position={[point.x, point.y, point.z]}>
      <AxisText color={color} halo={halo} size={size}>
        {point.text}
      </AxisText>
    </group>
  );
}

/**
 * Floor mark under the selected curve, in the thread color.
 * It shows which column the 2D chart is reading. It is not a yield.
 */
export function SliceCursor({
  timeIndex,
  timeCount,
  color,
}: {
  timeIndex: number;
  timeCount: number;
  color: string;
}) {
  const count = Math.max(timeCount, 1);
  const index = Math.min(Math.max(timeIndex, 0), count - 1);
  const x = timeToX(index, count);
  return (
    <mesh position={[x, 0.04, 0]} raycast={ignoreRaycast}>
      <boxGeometry args={[0.07, 0.028, SURFACE_LAYOUT.maturitySpan + 1.35]} />
      <meshBasicMaterial color={color} toneMapped={false} />
    </mesh>
  );
}

export function AxisGuide({
  dataset,
  index,
  theme,
}: {
  dataset: YieldCurveDataset;
  index: number;
  theme: LandscapeThemeId;
}) {
  const spec = landscapeTheme(theme);
  const timeCount = Math.max(dataset.snapshots.length, 1);
  const maxYield = useMemo(() => maxObservedYield(dataset), [dataset]);
  const ticks = useMemo(
    () => yieldTickLayout(index, timeCount, maxYield),
    [index, maxYield, timeCount],
  );
  const titles = useMemo(
    () => yieldAxisTitle(index, timeCount, maxYield),
    [index, maxYield, timeCount],
  );
  const anchor = useMemo(() => yieldAxisAnchor(index, timeCount), [index, timeCount]);
  const date = useMemo(() => dateAxisTitle(timeCount), [timeCount]);
  const maturity = useMemo(() => maturityAxisTitle(timeCount), [timeCount]);
  const years = useMemo(
    () => yearAxisLabels(dataset.snapshots.map((snapshot) => snapshot.date)),
    [dataset],
  );
  const tenors = useMemo(() => {
    const months = dataset.maturityMonths;
    const minMonths = months[0] ?? 3;
    const maxMonths = months[months.length - 1] ?? 360;
    return tenorAxisLabels(minMonths, maxMonths, timeCount);
  }, [dataset, timeCount]);
  const staffTop = yieldStaffTop(maxYield);
  const tickMarks = yieldAxisTicks(maxYield);
  const dateRule = useMemo(() => dateAxisRule(timeCount), [timeCount]);
  const maturityRule = useMemo(() => maturityAxisRule(timeCount), [timeCount]);
  const labels = useRef<THREE.Group>(null);
  const dateLine = useMemo(() => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(
        [dateRule.x0, dateRule.y, dateRule.z, dateRule.x1, dateRule.y, dateRule.z],
        3,
      ),
    );
    return geometry;
  }, [dateRule]);
  const maturityLine = useMemo(() => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(
        [
          maturityRule.x,
          maturityRule.y,
          maturityRule.z0,
          maturityRule.x,
          maturityRule.y,
          maturityRule.z1,
        ],
        3,
      ),
    );
    return geometry;
  }, [maturityRule]);
  useEffect(
    () => () => {
      dateLine.dispose();
      maturityLine.dispose();
    },
    [dateLine, maturityLine],
  );

  useFrame(({ camera, size }) => {
    const root = labels.current;
    if (!root || !(camera instanceof THREE.PerspectiveCamera)) return;
    camera.getWorldDirection(viewDirection);
    const steep = smoothstep(0.62, 0.92, -viewDirection.y);
    const compact = size.height < 300;
    if (compact) {
      for (const child of root.children) child.visible = false;
      return;
    }
    const fit = (name: string, x: number, y: number, z: number, fontSize: number, pixels: number) =>
      placeLabel(root, name, x, y, z, fontSize, pixels, camera, size.height);

    // A top-down view collapses the vertical staff. Ease the yield labels
    // out along the short-maturity side so they stay a row on that staff.
    ticks.forEach((tick, tickIndex) => {
      const spread = steep * tickIndex * 1.05;
      fit(tick.text, tick.x, tick.y, tick.z - spread, 0.34, 15);
    });
    const titleSpread = steep * ticks.length * 1.05;
    fit("yield-title", titles.title.x, titles.title.y, titles.title.z - titleSpread, 0.42, 16);
    fit("yield-unit", titles.unit.x, titles.unit.y, titles.unit.z - titleSpread, 0.26, 13);
    fit("date", date.x, date.y, date.z, 0.46, 18);
    fit("maturity", maturity.title.x, maturity.title.y, maturity.title.z, 0.4, 16);
    fit("maturity-scale", maturity.scale.x, maturity.scale.y, maturity.scale.z, 0.3, 13);
    for (const year of years) fit(`year-${year.text}`, year.x, year.y, year.z, 0.34, 14);
    for (const tenor of tenors) fit(`tenor-${tenor.text}`, tenor.x, tenor.y, tenor.z, 0.32, 14);
  });

  return (
    <group>
      <lineSegments geometry={dateLine} raycast={ignoreRaycast}>
        <lineBasicMaterial color={spec.axis} transparent opacity={0.85} />
      </lineSegments>
      <lineSegments geometry={maturityLine} raycast={ignoreRaycast}>
        <lineBasicMaterial color={spec.axis} transparent opacity={0.85} />
      </lineSegments>
      <mesh position={[anchor.x, staffTop / 2, anchor.z]} raycast={ignoreRaycast}>
        <boxGeometry args={[0.035, Math.max(staffTop, 0.2), 0.035]} />
        <meshBasicMaterial color={spec.axis} toneMapped={false} />
      </mesh>
      {tickMarks.map((pct) => (
        <mesh
          key={pct}
          position={[anchor.x, Math.max(yieldToY(pct), 0.04), anchor.z - 0.16]}
          raycast={ignoreRaycast}
        >
          <boxGeometry args={[0.16, 0.02, 0.02]} />
          <meshBasicMaterial color={spec.axis} toneMapped={false} />
        </mesh>
      ))}
      <Suspense fallback={null}>
        <group ref={labels}>
          {ticks.map((tick) => (
            <PlacedText
              key={tick.text}
              name={tick.text}
              point={tick}
              color={spec.axis}
              halo={spec.ground}
              size={0.34}
            />
          ))}
          <PlacedText
            name="yield-title"
            point={titles.title}
            color={spec.axis}
            halo={spec.ground}
            size={0.42}
          />
          <PlacedText
            name="yield-unit"
            point={titles.unit}
            color={spec.axis}
            halo={spec.ground}
            size={0.26}
          />
          <PlacedText name="date" point={date} color={spec.axis} halo={spec.ground} size={0.46} />
          <PlacedText
            name="maturity"
            point={maturity.title}
            color={spec.axis}
            halo={spec.ground}
            size={0.4}
          />
          <PlacedText
            name="maturity-scale"
            point={maturity.scale}
            color={spec.axis}
            halo={spec.ground}
            size={0.3}
          />
          {years.map((year) => (
            <PlacedText
              key={year.text}
              name={`year-${year.text}`}
              point={year}
              color={spec.axis}
              halo={spec.ground}
              size={0.34}
            />
          ))}
          {tenors.map((tenor) => (
            <PlacedText
              key={tenor.text}
              name={`tenor-${tenor.text}`}
              point={tenor}
              color={spec.axis}
              halo={spec.ground}
              size={0.32}
            />
          ))}
        </group>
      </Suspense>
    </group>
  );
}
