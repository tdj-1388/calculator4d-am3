import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Line, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { getAnalysis, getParams, useStore } from '@state/store';
import { SceneClient3 } from '../render/view3d/client';
import type { MeshData, RowGeometry3, SceneResult3 } from '../render/view3d/protocol';
import { makeSceneRequest3 } from '../render/view3d/request';
import { HALF, QUALITY, halfForDistance } from '../render/view3d/defaults';
import { Axes, boxPlanes, Cage, FieldArrows } from './Decor3D';
import { tint } from './palette';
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
    half: res.box.hi[0],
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

function Scene({
  geometry,
  colors,
  opacity,
  clipZ,
  walls,
  half,
}: {
  geometry: RowGeometry3[];
  colors: Map<string, string>;
  opacity: number;
  clipZ: number | null;
  walls: boolean;
  half: number;
}) {
  const clip = useMemo(
    () => [
      ...boxPlanes(half),
      ...(clipZ === null ? [] : [new THREE.Plane(new THREE.Vector3(0, 0, -1), clipZ)]),
    ],
    [clipZ, half],
  );
  return (
    <>
      <ambientLight intensity={0.7} />
      <directionalLight position={[5, -6, 8]} intensity={1.6} />
      <directionalLight position={[-5, 6, -3]} intensity={0.5} />
      <Cage half={half} walls={walls} />
      <Axes half={half} />
      {geometry.map((g) => {
        const color = colors.get(g.id) ?? '#0072B2';
        return (
          <group key={g.id}>
            {g.meshes.map((m, i) => (
              <SurfaceMesh
                key={i}
                mesh={m}
                color={m.constraint !== undefined ? tint(color, m.constraint) : color}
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
            {g.arrows ? <FieldArrows field={g.arrows} half={half} /> : null}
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

/** Watches the camera distance and asks for a bigger/smaller sampled cube (with hysteresis). */
function BoxLevel({ onLevel }: { onLevel: (half: number) => void }) {
  const current = useRef(HALF);
  useFrame(({ camera }) => {
    const next = halfForDistance(camera.position.length(), current.current);
    if (next !== current.current) {
      current.current = next;
      onLevel(next);
    }
  });
  return null;
}

export default function View3D({ active }: { active: boolean }) {
  const [failure, setFailure] = useState<string | null>(null);
  const activeRef = useRef(active);
  const wrap = useRef<HTMLDivElement>(null);
  const client = useRef<SceneClient3 | null>(null);
  const busy = useRef(false);
  const queued = useRef(false);
  const inputs = useRef({
    rows: useStore.getState().rows,
    sliders: useStore.getState().sliderValues,
    time: 0,
    half: HALF,
  });
  const recompute = useRef<() => void>(() => undefined);
  const [result, setResult] = useState<SceneResult3 | null>(null);
  const [opacity, setOpacity] = useState(1);
  const [clipOn, setClipOn] = useState(false);
  const [clipZ, setClipZ] = useState(0);
  const [walls, setWalls] = useState(false);
  // Half-size of the sampled cube: follows the camera distance, so zooming out shows more of the space
  const [half, setHalf] = useState(HALF);

  const rows = useStore((s) => s.rows);
  const sliderValues = useStore((s) => s.sliderValues);
  const time = useStore((s) => s.time);

  const recomputeImpl = () => {
    const c = client.current;
    if (!c || !activeRef.current) return;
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
      inputs.current.half,
      QUALITY,
    );
    void c.request(req).then((res) => {
      busy.current = false;
      if (res) {
        setFailure(null);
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
    activeRef.current = active;
    inputs.current = { rows, sliders: sliderValues, time, half };
    recompute.current = recomputeImpl;
  });
  useEffect(() => {
    client.current = new SceneClient3({ onFailure: (r) => setFailure(r) });
    recompute.current();
    return () => {
      client.current?.dispose();
      client.current = null;
    };
  }, []);
  useEffect(() => {
    recompute.current();
  }, [rows, sliderValues, time, active, half]);

  const colors = useMemo(() => new Map(rows.map((r) => [r.id, r.color])), [rows]);

  return (
    <div
      ref={wrap}
      className="view3d"
      data-testid="view3d"
      role="group"
      aria-label="Vista 3D: trascina per ruotare, rotellina per ingrandire, tasto destro per spostare"
    >
      {failure && (
        <div className="viewfail" role="alert">
          {failure}
        </div>
      )}
      <Canvas
        frameloop={active ? 'always' : 'never'}
        camera={{ position: [7.2, -8.4, 5.8], up: [0, 0, 1], fov: 45, near: 0.1, far: 6000 }}
        gl={{ localClippingEnabled: true, antialias: true }}
        dpr={[1, 2]}
      >
        <color attach="background" args={['#ffffff']} />
        <OrbitControls makeDefault enableDamping minDistance={1.5} maxDistance={3000} />
        <BoxLevel onLevel={setHalf} />
        <Scene
          geometry={result?.geometry ?? []}
          colors={colors}
          opacity={opacity}
          clipZ={clipOn ? clipZ : null}
          walls={walls}
          half={half}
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
          <input type="checkbox" checked={walls} onChange={(e) => setWalls(e.target.checked)} />{' '}
          Pareti quadrettate
        </label>
        <label>
          <input type="checkbox" checked={clipOn} onChange={(e) => setClipOn(e.target.checked)} />{' '}
          Piano di taglio z ≤
          <input
            type="range"
            min={-half}
            max={half}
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
                  <span style={{ background: tint(colors.get(g.id) ?? '#0072B2', i) }} />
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
