import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ArrowField } from '../render/view3d/protocol';
import { tickStep } from '../render/view3d/defaults';

const AXIS_COLOR = '#9a9fa6';
const textures = new Map<string, { tex: THREE.CanvasTexture; aspect: number }>();

/** Text rendered once into a canvas texture (no DOM overlay to mount/unmount, depth-tested). */
function textTexture(text: string, color: string, italic: boolean, bold: boolean) {
  const key = `${text}|${color}|${italic}|${bold}`;
  let t = textures.get(key);
  if (!t) {
    const px = 64;
    const font = `${italic ? 'italic ' : ''}${bold ? '700 ' : ''}${px}px ${italic ? 'Georgia, serif' : 'system-ui, sans-serif'}`;
    const c = document.createElement('canvas');
    const g = c.getContext('2d')!;
    g.font = font;
    const w = Math.ceil(g.measureText(text).width) + 16;
    c.width = w;
    c.height = px + 16;
    g.font = font;
    g.fillStyle = color;
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.fillText(text, w / 2, c.height / 2);
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    t = { tex, aspect: w / c.height };
    textures.set(key, t);
  }
  return t;
}

interface LabelProps {
  text: string;
  position: [number, number, number];
  /** World height of the text. */
  size: number;
  color?: string;
  italic?: boolean;
  bold?: boolean;
  /** Draw on top of surfaces (axis names). */
  onTop?: boolean;
}

function Label({
  text,
  position,
  size,
  color = '#7d848d',
  italic = false,
  bold = false,
  onTop = false,
}: LabelProps) {
  const { tex, aspect } = textTexture(text, color, italic, bold);
  return (
    <sprite position={position} scale={[size * aspect, size, 1]} renderOrder={onTop ? 10 : 0}>
      <spriteMaterial map={tex} transparent depthTest={!onTop} depthWrite={false} />
    </sprite>
  );
}

const AXES = [
  { name: 'x', dir: [1, 0, 0] },
  { name: 'y', dir: [0, 1, 0] },
  { name: 'z', dir: [0, 0, 1] },
] as const;

/** Planes (normals pointing inwards) that cut every object straight at the sampled cube. */
export function boxPlanes(half: number): THREE.Plane[] {
  return [0, 1, 2].flatMap((a) => {
    const n = new THREE.Vector3();
    return [
      new THREE.Plane(n.clone().setComponent(a, 1), half),
      new THREE.Plane(n.clone().setComponent(a, -1), half),
    ];
  });
}

const upTo = (dir: readonly number[]) =>
  new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(dir[0], dir[1], dir[2]),
  );

/** Axes from −half to +half with arrowheads, names and numbers every `tickStep(half)`. */
export function Axes({ half }: { half: number }) {
  const L = half;
  const k = half / 3; // size of arrowheads, labels offsets: relative to the initial view
  const step = tickStep(half);
  const n = Math.floor(L / step + 1e-9);
  const ticks = Array.from(
    { length: 2 * n + 1 },
    (_, i) => +((i - n) * step).toPrecision(8),
  ).filter((v) => v !== 0);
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
              <coneGeometry args={[0.11 * k, 0.34 * k, 14]} />
              <meshBasicMaterial color={color} />
            </mesh>
            {ticks.map((v) => {
              // numbers sit slightly off the axis so that they do not overlap the line
              const o = 0.22 * k;
              const off = name === 'z' ? [o, 0, 0] : name === 'x' ? [0, -o, 0] : [o, 0, 0];
              const pos = [dir[0] * v + off[0]!, dir[1] * v + off[1]!, dir[2] * v + off[2]!] as [
                number,
                number,
                number,
              ];
              return <Label key={v} text={String(v)} position={pos} size={0.22 * k} />;
            })}
          </group>
        );
      })}
      {AXES.map(({ name, dir }) => (
        <Label
          key={`name-${name}`}
          text={name}
          position={[dir[0] * (L + 0.55 * k), dir[1] * (L + 0.55 * k), dir[2] * (L + 0.55 * k)]}
          size={0.7 * k}
          color={AXIS_COLOR}
          italic
          bold
          onTop
        />
      ))}
      <Label text="0" position={[0.2 * k, -0.2 * k, 0]} size={0.22 * k} />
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
export function Cage({ half, walls = false }: { half: number; walls?: boolean }) {
  const L = half;
  const step = tickStep(half);
  const major = Math.max(1, Math.round((2 * L) / step));
  const refs = useRef<(THREE.Group | null)[]>([]);
  const edges = useMemo(
    () => new THREE.EdgesGeometry(new THREE.BoxGeometry(2 * L, 2 * L, 2 * L)),
    [L],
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
            key={`w${L}`}
            args={[2 * L, major, '#b9c1cb', '#d3d9e0']}
            rotation={rot(axis)}
            material-transparent
            material-opacity={0.55}
            material-depthWrite={false}
          />
        </group>
      ))}
      {/* the xy plane z = 0: fine lines every 0.5, principal lines every 1 */}
      <gridHelper
        key={`f${L}`}
        args={[2 * L, 2 * major, '#d9dde2', '#d9dde2']}
        rotation={[Math.PI / 2, 0, 0]}
        material-transparent
        material-opacity={0.6}
        material-depthWrite={false}
      />
      <gridHelper
        key={`g${L}`}
        args={[2 * L, major, '#aab0b8', '#aab0b8']}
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

export function FieldArrows({ field, half }: { field: ArrowField; half: number }) {
  const L = half;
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
  }, [field, n, L]);
  return (
    <instancedMesh ref={ref} args={[geo, undefined, Math.max(1, n)]}>
      <meshStandardMaterial color="#ffffff" />
    </instancedMesh>
  );
}
