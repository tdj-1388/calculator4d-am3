import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, Line } from '@react-three/drei';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ArrowField } from '../render/view3d/protocol';
import { HALF } from '../render/view3d/defaults';

const L = HALF;
const AXIS_COLOR = '#9a9fa6';
const AXES = [
  { name: 'x', dir: [1, 0, 0] },
  { name: 'y', dir: [0, 1, 0] },
  { name: 'z', dir: [0, 0, 1] },
] as const;

/** Planes (normals pointing inwards) that cut every object straight at the sampled cube. */
export const BOX_PLANES: THREE.Plane[] = [0, 1, 2].flatMap((a) => {
  const n = new THREE.Vector3();
  const lo = n.clone().setComponent(a, 1);
  const hi = n.clone().setComponent(a, -1);
  return [new THREE.Plane(lo, L), new THREE.Plane(hi, L)];
});

const upTo = (dir: readonly number[]) =>
  new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(dir[0], dir[1], dir[2]),
  );

/** Axes from −L to +L with arrowheads, names and numbers at every integer. */
export function Axes() {
  const ticks = Array.from({ length: 2 * L + 1 }, (_, i) => i - L).filter((v) => v !== 0);
  return (
    <>
      {AXES.map(({ name, dir }) => {
        const color = AXIS_COLOR;
        const a = dir.map((d) => d * -L) as [number, number, number];
        const b = dir.map((d) => d * L) as [number, number, number];
        return (
          <group key={name}>
            <Line points={[a, b]} color={color} lineWidth={3.2} />
            <mesh position={b} quaternion={upTo(dir)}>
              <coneGeometry args={[0.11, 0.34, 14]} />
              <meshBasicMaterial color={color} />
            </mesh>
            {ticks.map((v) => {
              // numbers sit slightly off the axis so that they do not overlap the line
              const off = name === 'z' ? [0.22, 0, 0] : name === 'x' ? [0, -0.22, 0] : [0.22, 0, 0];
              const pos = [dir[0] * v + off[0]!, dir[1] * v + off[1]!, dir[2] * v + off[2]!] as [
                number,
                number,
                number,
              ];
              return (
                <Html
                  key={v}
                  position={pos}
                  center
                  zIndexRange={[4, 0]}
                  style={{
                    pointerEvents: 'none',
                    color: '#5b6470',
                    fontSize: 11,
                    userSelect: 'none',
                  }}
                >
                  {v}
                </Html>
              );
            })}
          </group>
        );
      })}
      {AXES.map(({ name, dir }) => (
        <Html
          key={`name-${name}`}
          position={[dir[0] * (L + 0.5), dir[1] * (L + 0.5), dir[2] * (L + 0.5)]}
          center
          zIndexRange={[5, 0]}
          style={{
            pointerEvents: 'none',
            color: AXIS_COLOR,
            fontStyle: 'italic',
            fontWeight: 800,
            fontSize: 26,
            fontFamily: 'Georgia, serif',
          }}
        >
          <span data-axis-label={name}>{name}</span>
        </Html>
      ))}
      <Html
        position={[0.16, -0.16, 0]}
        center
        style={{ pointerEvents: 'none', color: '#5b6470', fontSize: 11 }}
      >
        0
      </Html>
    </>
  );
}

const FACES: { axis: 0 | 1 | 2; sign: 1 | -1 }[] = [0, 1, 2].flatMap((a) => [
  { axis: a as 0 | 1 | 2, sign: 1 as const },
  { axis: a as 0 | 1 | 2, sign: -1 as const },
]);

/**
 * Light "cage": a grid on each face of the cube that lies *behind* the objects (opposite to the
 * camera), the xy plane at z = 0, and the cube edges — all at low opacity — to read positions in space.
 */
export function Cage({ walls = false }: { walls?: boolean }) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  const edges = useMemo(
    () => new THREE.EdgesGeometry(new THREE.BoxGeometry(2 * L, 2 * L, 2 * L)),
    [],
  );
  useFrame(({ camera }) => {
    FACES.forEach(({ axis, sign }, i) => {
      const g = refs.current[i];
      if (g) g.visible = sign * camera.position.getComponent(axis) < 0;
    });
  });
  const rot = (axis: number): [number, number, number] =>
    axis === 2 ? [Math.PI / 2, 0, 0] : axis === 0 ? [0, 0, Math.PI / 2] : [0, 0, 0];
  return (
    <>
      {(walls ? FACES : []).map(({ axis, sign }, i) => (
        <group
          key={`${axis}${sign}`}
          ref={(el) => {
            refs.current[i] = el;
          }}
          position={[
            axis === 0 ? sign * L : 0,
            axis === 1 ? sign * L : 0,
            axis === 2 ? sign * L : 0,
          ]}
        >
          <gridHelper
            args={[2 * L, 2 * L, '#b9c1cb', '#d3d9e0']}
            rotation={rot(axis)}
            material-transparent
            material-opacity={0.55}
            material-depthWrite={false}
          />
        </group>
      ))}
      {/* the xy plane z = 0: fine lines every 0.5, principal lines every 1 */}
      <gridHelper
        args={[2 * L, 4 * L, '#d9dde2', '#d9dde2']}
        rotation={[Math.PI / 2, 0, 0]}
        material-transparent
        material-opacity={0.6}
        material-depthWrite={false}
      />
      <gridHelper
        args={[2 * L, 2 * L, '#aab0b8', '#aab0b8']}
        rotation={[Math.PI / 2, 0, 0]}
        material-transparent
        material-opacity={0.7}
        material-depthWrite={false}
      />
      <lineSegments geometry={edges}>
        <lineBasicMaterial color="#b4bac2" transparent opacity={0.8} />
      </lineSegments>
    </>
  );
}

/** One merged geometry: shaft + head along +Y, base at the origin, total length 1. */
function arrowGeometry() {
  const shaft = new THREE.CylinderGeometry(0.03, 0.03, 0.68, 8);
  shaft.translate(0, 0.34, 0);
  const head = new THREE.ConeGeometry(0.1, 0.32, 12);
  head.translate(0, 0.84, 0);
  const g = mergeGeometries([shaft, head]);
  shaft.dispose();
  head.dispose();
  return g;
}

export function FieldArrows({ field }: { field: ArrowField }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => arrowGeometry(), []);
  const n = field.mags.length;
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const d = new THREE.Vector3();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    const mat = new THREE.Matrix4();
    const len = ((2 * L) / (n > 300 ? 14 : 7)) * 0.85;
    s.set(len, len, len);
    const maxMag = field.mags.reduce((a, b) => Math.max(a, b), 0) || 1;
    const lowC = new THREE.Color('#56B4E9');
    const highC = new THREE.Color('#D55E00');
    const col = new THREE.Color();
    for (let i = 0; i < n; i++) {
      d.set(field.dirs[3 * i]!, field.dirs[3 * i + 1]!, field.dirs[3 * i + 2]!);
      q.setFromUnitVectors(up, d);
      // centre the arrow on the sample point
      p.set(
        field.origins[3 * i]!,
        field.origins[3 * i + 1]!,
        field.origins[3 * i + 2]!,
      ).addScaledVector(d, -len / 2);
      mat.compose(p, q, s);
      m.setMatrixAt(i, mat);
      m.setColorAt(i, col.copy(lowC).lerp(highC, (field.mags[i] as number) / maxMag));
    }
    m.count = n;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [field, n]);
  return (
    <instancedMesh ref={ref} args={[geo, undefined, Math.max(1, n)]}>
      <meshStandardMaterial color="#ffffff" />
    </instancedMesh>
  );
}
