import { describe, expect, it } from 'vitest';
import { meshArea, meshTopology, meshVolume, solidMesh, type Scalar3 } from '@core/geometry';

// T2 (docs/06): E = {x²+y² ≤ z ≤ 1−x², x ≥ 0, y ≥ 0}.
// Expected values from the SymPy oracle (tests/golden/casi_verificati.py):
//   volume √2π/16, area of C (face y = 0, between z = x² and z = 1−x²) √2/3.
const g: Scalar3[] = [
  (x, y, z) => x * x + y * y - z, // 0: paraboloid z = x²+y²
  (x, _y, z) => z - 1 + x * x, //     1: cylinder  z = 1−x²
  (x) => -x, //                      2: plane x = 0
  (_x, y) => -y, //                  3: plane y = 0 (component C)
];
const box = {
  lo: [-0.213, -0.217, -0.211] as [number, number, number],
  hi: [0.9, 1.1, 1.2] as [number, number, number],
};

describe('T2 solid', () => {
  const N: [number, number, number] = [60, 72, 84];
  const s = solidMesh(g, box, N);

  it('has the 4 boundary components', () => {
    expect(s.components.map((c) => c.constraint)).toEqual([0, 1, 2, 3]);
  });

  it('is a closed outward-oriented surface with volume √2π/16', () => {
    expect(meshTopology(s.whole).closed).toBe(true);
    const V = (Math.SQRT2 * Math.PI) / 16;
    expect(Math.abs(meshVolume(s.whole) / V - 1)).toBeLessThan(0.02);
  });

  it('area of component C (y = 0) is √2/3', () => {
    const C = s.components.find((c) => c.constraint === 3)!;
    expect(Math.abs(meshArea(C.mesh) / (Math.SQRT2 / 3) - 1)).toBeLessThan(0.04);
  });

  it('component normals are the outward ∇g_i/‖∇g_i‖', () => {
    const planeY = s.components.find((c) => c.constraint === 3)!.mesh;
    for (let i = 0; i < planeY.indices.length; i++) {
      const v = 3 * (planeY.indices[i] as number);
      expect(planeY.normals[v + 1]).toBeCloseTo(-1, 3);
    }
    const para = s.components.find((c) => c.constraint === 0)!.mesh;
    for (let i = 0; i < para.indices.length; i += 7) {
      const v = 3 * (para.indices[i] as number);
      const [x, y] = [para.positions[v]!, para.positions[v + 1]!];
      const l = Math.hypot(2 * x, 2 * y, -1);
      expect(para.normals[v + 2]).toBeCloseTo(-1 / l, 3); // ∇g = (2x, 2y, −1): points downward
    }
  });
});
