import { SCENA_3D } from '../../../src/examples/scena3d';
import { describe, expect, it } from 'vitest';
import { analyzeRows, evaluateParams } from '@core/objects';
import { meshArea, meshTopology, meshVolume, polylineLength } from '@core/geometry';
import { transferList3 } from '../../../src/render/view3d/protocol';
import { HALF, QUALITY } from '../../../src/render/view3d/defaults';
import { buildScene3 } from '../../../src/render/view3d/scene';
import { makeSceneRequest3 } from '../../../src/render/view3d/request';

function buildResult(sources: string[], R: number, quality: number) {
  const a = analyzeRows(sources.map((source, i) => ({ id: String(i), source })));
  const p = evaluateParams(a, {});
  return buildScene3(makeSceneRequest3(1, a, () => true, p, 0, R, quality));
}

function build(sources: string[], R = 3, quality = 56) {
  const a = analyzeRows(sources.map((source, i) => ({ id: String(i), source })));
  const p = evaluateParams(a, {});
  const req = makeSceneRequest3(1, a, () => true, p, 0, R, quality);
  return buildScene3(req).geometry;
}

describe('buildScene3', () => {
  it('transfer list has no duplicate buffers (solid components share vertices)', () => {
    const res = buildResult(['x^2+y^2<=z<=1-x^2, x>=0, y>=0'], 1.3, 40);
    const list = transferList3(res);
    expect(new Set(list).size).toBe(list.length);
  });

  it('T2 solid: 4 boundary components with their constraint labels', () => {
    const [g] = build(['x^2+y^2<=z<=1-x^2, x>=0, y>=0'], 1.3, 72);
    expect(g!.error).toBeUndefined();
    expect(g!.meshes.map((m) => m.constraint)).toEqual([0, 1, 2, 3]);
    expect(g!.constraints).toEqual(['x^2+y^2 ≤ z', 'z ≤ 1-x^2', 'x ≥ 0', 'y ≥ 0']);
  });

  it('sphere x²+y²+z²=4: area 16π (implicit)', () => {
    const [g] = build(['x^2+y^2+z^2=4'], 2.6, 56);
    expect(Math.abs(meshArea(g!.meshes[0]!) / (16 * Math.PI) - 1)).toBeLessThan(0.02);
  });

  it('helix with range: length = 4π·√(1+1/16)', () => {
    const [g] = build(['(cos(t), sin(t), t/4), 0<=t<=4pi']);
    expect(polylineLength(g!.curves[0]!)).toBeCloseTo(4 * Math.PI * Math.sqrt(1 + 1 / 16), 3);
  });

  it('parametric sphere with phi from the z axis defaults to φ ∈ [0, π]: area 4π', () => {
    const [g] = build(['(sin(phi)cos(theta), sin(phi)sin(theta), cos(phi))'], 2, 48);
    expect(Math.abs(meshArea(g!.meshes[0]!) / (4 * Math.PI) - 1)).toBeLessThan(0.02);
  });

  it('Möbius strip: area 20.246 (midpoint rule, 1500×400, independent Python) and not closed (not a closed surface)', () => {
    const [g] = build(
      ['((2+u cos(v/2)) cos(v), (2+u cos(v/2)) sin(v), u sin(v/2)), -0.8<=u<=0.8, 0<=v<=2pi'],
      4,
      48,
    );
    expect(g!.error).toBeUndefined();
    expect(meshTopology(g!.meshes[0]!).closed).toBe(false);
    expect(Math.abs(meshArea(g!.meshes[0]!) / 20.2462 - 1)).toBeLessThan(0.01);
  });

  it('field (y,-x,0): arrows are tangent circles (F·r = 0), all of magnitude |(x,y)|', () => {
    const [g] = build(['F=(y,-x,0)']);
    const a = g!.arrows!;
    expect(a.mags.length).toBeGreaterThan(100);
    for (let i = 0; i < a.mags.length; i++) {
      const x = a.origins[3 * i]!;
      const y = a.origins[3 * i + 1]!;
      expect(a.dirs[3 * i]! * x + a.dirs[3 * i + 1]! * y).toBeCloseTo(0, 5);
      expect(a.mags[i]).toBeCloseTo(Math.hypot(x, y), 4);
    }
  });

  it('graph z = sin(x)cos(y) and 3D point', () => {
    const [s, p] = build(['z=sin(x)*cos(y)', 'P=(1,2,3)']);
    expect(s!.meshes[0]!.indices.length).toBeGreaterThan(1000);
    expect(p!.points).toEqual([[1, 2, 3]]);
  });

  it('reports errors per row instead of throwing', () => {
    const [g] = build(['y=z^2+x']); // not z = f(x,y)
    expect(g).toBeDefined();
  });
});

describe('T2 with the exact settings used by the app (fitBox, HALF, QUALITY)', () => {
  const [g] = build(['x^2+y^2<=z<=1-x^2, x>=0, y>=0'], HALF, QUALITY);
  const parts = g!.meshes;
  const indices = Uint32Array.from(parts.flatMap((m) => [...m.indices]));
  const whole = { positions: parts[0]!.positions, normals: parts[0]!.normals, indices };

  it('boundary is closed, outward oriented, volume √2π/16', () => {
    expect(meshTopology(whole).closed).toBe(true);
    expect(Math.abs(meshVolume(whole) / ((Math.SQRT2 * Math.PI) / 16) - 1)).toBeLessThan(0.02);
  });
  it('component C (y = 0, constraint 3) has area √2/3', () => {
    const C = parts.find((m) => m.constraint === 3)!;
    expect(Math.abs(meshArea(C) / (Math.SQRT2 / 3) - 1)).toBeLessThan(0.04);
  });
});

describe('SCENA_3D (F3 acceptance gallery)', () => {
  it('every example builds without errors and draws something', () => {
    const geo = build(SCENA_3D, 3, 48);
    expect(geo).toHaveLength(SCENA_3D.length);
    for (const g of geo) {
      expect(g.error, g.id).toBeUndefined();
      const drawn = g.meshes.length + g.curves.length + (g.arrows ? 1 : 0) + g.points.length;
      expect(drawn, SCENA_3D[Number(g.id)]).toBeGreaterThan(0);
    }
  });

  it('torus (R=2, r=√0.5) area 4π²·R·r and χ = 0 (closed)', () => {
    const [g] = build(['(sqrt(x^2+y^2)-2)^2+z^2=0.5'], 3, 96);
    const m = g!.meshes[0]!;
    expect(Math.abs(meshArea(m) / (4 * Math.PI ** 2 * 2 * Math.sqrt(0.5)) - 1)).toBeLessThan(0.02);
    const t = meshTopology(m);
    expect(t.closed).toBe(true);
    expect(t.vertices - t.edges + t.faces).toBe(0);
  });
});

describe('user ranges on implicit surfaces', () => {
  it('cylinder x²+y²=25 with -4<=z<=4: area 2π·5·8, cut exactly at z = ±4', () => {
    const [g] = build(['x^2+y^2=25, -4<=z<=4'], 8, 80);
    expect(g!.error).toBeUndefined();
    const m = g!.meshes[0]!;
    expect(Math.abs(meshArea(m) / (2 * Math.PI * 5 * 8) - 1)).toBeLessThan(0.03);
    let zmin = Infinity;
    let zmax = -Infinity;
    for (let i = 2; i < m.positions.length; i += 3) {
      zmin = Math.min(zmin, m.positions[i]!);
      zmax = Math.max(zmax, m.positions[i]!);
    }
    expect(zmin).toBeCloseTo(-4, 5);
    expect(zmax).toBeCloseTo(4, 5);
  });
});
