import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Html, Line, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { getAnalysis, getParams, useStore } from '@state/store';
import { SceneClient3 } from '../render/view3d/client';
import type { ArrowField, MeshData, RowGeometry3, SceneResult3 } from '../render/view3d/protocol';
import { makeSceneRequest3 } from '../render/view3d/request';
import { HALF, QUALITY } from '../render/view3d/defaults';
import { colorOf } from './palette';
import './View3D.css';

function summary(res: SceneResult3) {
  let meshes = 0,
    triangles = 0,
    curves = 0,
    arrows = 0,
    points = 0,
    components = 0,
    errors = 0;
  for (const g of res.geometry) {
    meshes += g.meshes.length;
    for (const m of g.meshes) triangles += m.indices.length / 3;
    components += g.meshes.filter((m) => m.constraint !== undefined).length;
    curves += g.curves.length;
    arrows += g.arrows ? g.arrows.mags.length : 0;
    points += g.points.length;
    if (g.error) errors++;
  }
  return {
    objects: res.geometry.length,
    meshes,
    triangles,
    curves,
    arrows,
    points,
    components,
    errors,
    ms: +res.ms.toFixed(1),
  };
}

function SurfaceMesh({
  mesh,
  color,
  opacity,
  clip,
}: {
  mesh: MeshData;
  color: string;
  opacity: number;
  clip: THREE.Plane[];
}) {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(mesh.positions, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(mesh.normals, 3));
    g.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
    return g;
  }, [mesh]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo}>
      <meshStandardMaterial
        color={color}
        side={THREE.DoubleSide}
        transparent={opacity < 1}
        opacity={opacity}
        depthWrite={opacity >= 1}
        clippingPlanes={clip}
        roughness={0.55}
        metalness={0.05}
      />
    </mesh>
  );
}

function Arrows({ field }: { field: ArrowField }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const n = field.mags.length;
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const d = new THREE.Vector3();
    const mat = new THREE.Matrix4();
    const len = ((2 * HALF) / (n > 300 ? 14 : 7)) * 0.8;
    for (let i = 0; i < n; i++) {
      d.set(field.dirs[3 * i]!, field.dirs[3 * i + 1]!, field.dirs[3 * i + 2]!);
      q.setFromUnitVectors(up, d);
      // the cone is centred on its origin; shift so the arrow starts at the sample point
      const p = new THREE.Vector3(
        field.origins[3 * i]!,
        field.origins[3 * i + 1]!,
        field.origins[3 * i + 2]!,
      ).addScaledVector(d, len / 2);
      mat.compose(p, q, new THREE.Vector3(len, len, len));
      m.setMatrixAt(i, mat);
    }
    const maxMag = field.mags.reduce((a, b) => Math.max(a, b), 0) || 1;
    const lowC = new THREE.Color('#56B4E9');
    const highC = new THREE.Color('#D55E00');
    const col = new THREE.Color();
    for (let i = 0; i < n; i++)
      m.setColorAt(i, col.copy(lowC).lerp(highC, (field.mags[i] as number) / maxMag));
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.count = n;
    m.instanceMatrix.needsUpdate = true;
  }, [field, n]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, Math.max(1, n)]}>
      <coneGeometry args={[0.07, 1, 8]} />
      <meshStandardMaterial color="#ffffff" />
    </instancedMesh>
  );
}

function Axes() {
  const L = HALF;
  const axes: [string, [number, number, number], string][] = [
    ['x', [L, 0, 0], '#c0392b'],
    ['y', [0, L, 0], '#27ae60'],
    ['z', [0, 0, L], '#2980b9'],
  ];
  return (
    <>
      {axes.map(([name, end, col]) => (
        <group key={name}>
          <Line points={[[0, 0, 0], end]} color={col} lineWidth={1.5} />
          <Html
            position={end}
            center
            style={{ pointerEvents: 'none', color: col, fontStyle: 'italic' }}
          >
            {name}
          </Html>
        </group>
      ))}
      <gridHelper args={[2 * L, 2 * L, '#9aa3ad', '#d5dae0']} rotation={[Math.PI / 2, 0, 0]} />
    </>
  );
}

function Scene({
  geometry,
  colors,
  opacity,
  clipZ,
}: {
  geometry: RowGeometry3[];
  colors: Map<string, string>;
  opacity: number;
  clipZ: number | null;
}) {
  const clip = useMemo(
    () => (clipZ === null ? [] : [new THREE.Plane(new THREE.Vector3(0, 0, -1), clipZ)]),
    [clipZ],
  );
  return (
    <>
      <ambientLight intensity={0.7} />
      <directionalLight position={[5, -6, 8]} intensity={1.6} />
      <directionalLight position={[-5, 6, -3]} intensity={0.5} />
      <Axes />
      {geometry.map((g) => {
        const color = colors.get(g.id) ?? '#0072B2';
        return (
          <group key={g.id}>
            {g.meshes.map((m, i) => (
              <SurfaceMesh
                key={i}
                mesh={m}
                color={m.constraint !== undefined ? colorOf(m.constraint) : color}
                opacity={opacity}
                clip={clip}
              />
            ))}
            {g.curves.map((c, i) => (
              <Line
                key={i}
                points={Array.from(
                  { length: c.length / 3 },
                  (_, k) => [c[3 * k]!, c[3 * k + 1]!, c[3 * k + 2]!] as [number, number, number],
                )}
                color={color}
                lineWidth={2.5}
              />
            ))}
            {g.arrows ? <Arrows field={g.arrows} /> : null}
            {g.points.map((p, i) => (
              <mesh key={i} position={p}>
                <sphereGeometry args={[0.08, 16, 16]} />
                <meshStandardMaterial color={color} />
              </mesh>
            ))}
          </group>
        );
      })}
    </>
  );
}

export default function View3D() {
  const wrap = useRef<HTMLDivElement>(null);
  const client = useRef<SceneClient3 | null>(null);
  const busy = useRef(false);
  const queued = useRef(false);
  const inputs = useRef({
    rows: useStore.getState().rows,
    sliders: useStore.getState().sliderValues,
    time: 0,
  });
  const recompute = useRef<() => void>(() => undefined);
  const [result, setResult] = useState<SceneResult3 | null>(null);
  const [opacity, setOpacity] = useState(1);
  const [clipOn, setClipOn] = useState(false);
  const [clipZ, setClipZ] = useState(0);

  const rows = useStore((s) => s.rows);
  const sliderValues = useStore((s) => s.sliderValues);
  const time = useStore((s) => s.time);

  const recomputeImpl = () => {
    const c = client.current;
    if (!c) return;
    if (busy.current) {
      queued.current = true;
      return;
    }
    busy.current = true;
    const { rows: rs, sliders, time: t } = inputs.current;
    const analysis = getAnalysis(rs);
    const params = getParams(analysis, sliders);
    const vis = new Map(rs.map((r) => [r.id, r.visible]));
    const req = makeSceneRequest3(
      c.nextSeq(),
      analysis,
      (id) => vis.get(id) ?? true,
      params,
      t,
      HALF,
      QUALITY,
    );
    void c.request(req).then((res) => {
      busy.current = false;
      if (res) {
        setResult(res);
        const errors: Record<string, string> = {};
        for (const g of res.geometry) if (g.error) errors[g.id] = g.error;
        useStore.getState().setSceneErrors(errors);
        if (wrap.current) wrap.current.dataset.scene = JSON.stringify(summary(res));
      }
      if (queued.current) {
        queued.current = false;
        recompute.current();
      }
    });
  };

  useEffect(() => {
    inputs.current = { rows, sliders: sliderValues, time };
    recompute.current = recomputeImpl;
  });
  useEffect(() => {
    client.current = new SceneClient3();
    recompute.current();
    return () => {
      client.current?.dispose();
      client.current = null;
    };
  }, []);
  useEffect(() => {
    recompute.current();
  }, [rows, sliderValues, time]);

  const colors = useMemo(() => new Map(rows.map((r, i) => [r.id, colorOf(i)])), [rows]);

  return (
    <div
      ref={wrap}
      className="view3d"
      data-testid="view3d"
      role="img"
      aria-label="Vista grafica 3D: trascina per ruotare, rotellina per ingrandire, tasto destro per spostare"
    >
      <Canvas
        camera={{ position: [5.5, -6.5, 4.5], up: [0, 0, 1], fov: 45, near: 0.1, far: 200 }}
        gl={{ localClippingEnabled: true, antialias: true }}
        dpr={[1, 2]}
      >
        <color attach="background" args={['#ffffff']} />
        <OrbitControls makeDefault enableDamping />
        <Scene
          geometry={result?.geometry ?? []}
          colors={colors}
          opacity={opacity}
          clipZ={clipOn ? clipZ : null}
        />
      </Canvas>
      <div className="view3d__tools">
        <label>
          Opacità
          <input
            type="range"
            min={0.1}
            max={1}
            step={0.05}
            value={opacity}
            aria-label="Opacità"
            onChange={(e) => setOpacity(Number(e.target.value))}
          />
        </label>
        <label>
          <input type="checkbox" checked={clipOn} onChange={(e) => setClipOn(e.target.checked)} />{' '}
          Piano di taglio z ≤
          <input
            type="range"
            min={-HALF}
            max={HALF}
            step={0.1}
            value={clipZ}
            aria-label="Quota del piano di taglio"
            disabled={!clipOn}
            onChange={(e) => setClipZ(Number(e.target.value))}
          />
          <output>{clipZ.toFixed(1)}</output>
        </label>
        {result?.geometry.some((g) => g.constraints) ? (
          <ul className="view3d__legend" aria-label="Componenti del bordo">
            {result.geometry.flatMap((g) =>
              (g.constraints ?? []).map((txt, i) => (
                <li key={`${g.id}-${i}`}>
                  <span style={{ background: colorOf(i) }} />
                  {txt}
                </li>
              )),
            )}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
