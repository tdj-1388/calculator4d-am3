import { describe, expect, it } from 'vitest';
import {
  fitBox,
  marchTets,
  meshArea,
  meshTopology,
  meshVolume,
  parametricSurface,
  polylineLength,
  sampleCurve3,
} from '@core/geometry';

const PI = Math.PI;
const box = (r: number) => ({
  lo: [-r, -r, -r] as [number, number, number],
  hi: [r, r, r] as [number, number, number],
});

describe('marchTets: closed surfaces', () => {
  // grid 48³ on [-1.3,1.3]: h ≈ 0.054; chordal error of the sphere ≈ h²/(8R) → area within ~1%.
  const sphere = marchTets((x, y, z) => x * x + y * y + z * z - 1, box(1.3), [48, 48, 48]);
  it('sphere: area 4π, volume 4π/3, χ = 2, closed and outward oriented', () => {
    expect(meshArea(sphere)).toBeCloseTo(4 * PI, 0);
    expect(Math.abs(meshArea(sphere) / (4 * PI) - 1)).toBeLessThan(0.02);
    expect(Math.abs(meshVolume(sphere) / ((4 * PI) / 3) - 1)).toBeLessThan(0.02);
    const t = meshTopology(sphere);
    expect(t.closed).toBe(true);
    expect(t.vertices - t.edges + t.faces).toBe(2);
  });

  it('torus: area 4π²Rr, χ = 0', () => {
    const R = 1;
    const r = 0.4;
    const torus = marchTets(
      (x, y, z) => (Math.hypot(x, y) - R) ** 2 + z * z - r * r,
      { lo: [-1.6, -1.6, -0.7], hi: [1.6, 1.6, 0.7] },
      [96, 96, 44],
    );
    expect(Math.abs(meshArea(torus) / (4 * PI * PI * R * r) - 1)).toBeLessThan(0.02);
    const t = meshTopology(torus);
    expect(t.closed).toBe(true);
    expect(t.vertices - t.edges + t.faces).toBe(0);
  });

  it('normals point towards f > 0', () => {
    const m = marchTets((x, y, z) => x * x + y * y + z * z - 1, box(1.3), [24, 24, 24]);
    let bad = 0;
    for (let i = 0; i < m.positions.length; i += 3) {
      const d =
        m.normals[i]! * m.positions[i]! +
        m.normals[i + 1]! * m.positions[i + 1]! +
        m.normals[i + 2]! * m.positions[i + 2]!;
      if (d <= 0) bad++;
    }
    expect(bad).toBe(0);
  });
});

describe('parametricSurface', () => {
  it('sphere with φ from the z axis, φ ∈ [0,π]: area 4π', () => {
    const m = parametricSurface(
      (th, ph, o) => {
        o[0] = Math.sin(ph) * Math.cos(th);
        o[1] = Math.sin(ph) * Math.sin(th);
        o[2] = Math.cos(ph);
      },
      [0, 2 * PI],
      [0, PI],
      96,
      48,
    );
    expect(Math.abs(meshArea(m) / (4 * PI) - 1)).toBeLessThan(0.01);
  });

  it('normal is ∂u×∂v: graph z = x² + y² has upward normals', () => {
    const m = parametricSurface(
      (x, y, o) => ((o[0] = x), (o[1] = y), (o[2] = x * x + y * y)),
      [-1, 1],
      [-1, 1],
      8,
      8,
    );
    for (let i = 2; i < m.normals.length; i += 3) expect(m.normals[i]).toBeGreaterThan(0);
  });

  it('drops cells where the function is not finite', () => {
    const m = parametricSurface(
      (x, y, o) => ((o[0] = x), (o[1] = y), (o[2] = Math.sqrt(x))),
      [-1, 1],
      [0, 1],
      10,
      4,
    );
    expect(m.indices.length).toBeGreaterThan(0);
    for (let i = 0; i < m.indices.length; i++)
      expect(m.positions[3 * (m.indices[i] as number)]).toBeGreaterThanOrEqual(-1e-6);
  });
});

describe('sampleCurve3', () => {
  it('helix (cos t, sin t, t), t ∈ [0,4π]: length 4π√2', () => {
    const c = sampleCurve3(
      (t, o) => ((o[0] = Math.cos(t)), (o[1] = Math.sin(t)), (o[2] = t)),
      0,
      4 * PI,
      2000,
    );
    expect(c).toHaveLength(1);
    expect(polylineLength(c[0]!)).toBeCloseTo(4 * PI * Math.SQRT2, 3);
  });
  it('splits at non-finite values', () => {
    const c = sampleCurve3((t, o) => ((o[0] = t), (o[1] = Math.sqrt(t)), (o[2] = 0)), -1, 1, 100);
    expect(c).toHaveLength(1);
  });
});

describe('fitBox', () => {
  it('tight box around the T2 solid contains it with a small margin', () => {
    const F = (x: number, y: number, z: number) =>
      Math.max(x * x + y * y - z, z - 1 + x * x, -x, -y);
    const b = fitBox(F, box(4))!;
    // the solid spans x ∈ [0, √2/2], y ∈ [0, 1], z ∈ [0, 1]
    for (const [a, lo, hi] of [
      [0, 0, Math.SQRT1_2],
      [1, 0, 1],
      [2, 0, 1],
    ] as const) {
      expect(b.lo[a]).toBeLessThan(lo);
      expect(b.hi[a]).toBeGreaterThan(hi);
      expect(b.hi[a]! - b.lo[a]!).toBeLessThan(hi - lo + 0.9);
    }
  });
  it('returns null when nothing is inside', () => {
    expect(fitBox(() => 1, box(1))).toBeNull();
  });
});
