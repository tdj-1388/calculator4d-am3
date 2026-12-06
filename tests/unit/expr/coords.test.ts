import { describe, expect, it } from 'vitest';
import { analyzeRows, evaluateParams, type CoordSystem } from '@core/objects';
import { meshArea, meshTopology, meshVolume } from '@core/geometry';
import { buildScene3 } from '../../../src/render/view3d/scene';
import { makeSceneRequest3 } from '../../../src/render/view3d/request';

function row(source: string, coords?: CoordSystem) {
  const a = analyzeRows([{ id: 'r', source, ...(coords ? { coords } : {}) }]);
  return a.rows[0]!;
}
function geo(source: string, coords?: CoordSystem, R = 3, q = 48) {
  const a = analyzeRows([{ id: 'r', source, ...(coords ? { coords } : {}) }]);
  const p = evaluateParams(a, {});
  return buildScene3(makeSceneRequest3(1, a, () => true, p, 0, R, q)).geometry[0]!;
}
const PI = Math.PI;

describe('coordinate systems: classification', () => {
  it('rho = f(theta) is a polar curve; rho = 2 untagged defaults to polar (circle)', () => {
    expect(row('rho=2+cos(theta)').kind).toBe('polar');
    expect(row('rho=2+cos(theta)').coords).toBe('polar');
    expect(row('rho=2').kind).toBe('polar');
  });
  it('the same `rho = 2` is a sphere or a cylinder depending on the chosen system', () => {
    expect(row('rho=2', 'spherical').kind).toBe('parametric3d-surface');
    expect(row('rho=2', 'spherical').coords).toBe('spherical');
    expect(row('rho=2, 0<=z<=1', 'cylindrical').kind).toBe('parametric3d-surface');
    expect(row('rho=2, 0<=z<=1', 'cylindrical').coords).toBe('cylindrical');
  });
  it('is inferred without a tag when unambiguous: phi ⇒ spherical, z ⇒ cylindrical', () => {
    expect(row('rho=1+cos(phi)').coords).toBe('spherical');
    expect(row('rho=1+z^2').coords).toBe('cylindrical');
    expect(row('z=rho*cos(theta)').coords).toBe('cylindrical');
    expect(row('z=rho*cos(theta)').kind).toBe('parametric3d-surface');
  });
  it('regions and solids in ρ, φ become Cartesian', () => {
    expect(row('rho<=1').kind).toBe('region2d');
    expect(row('rho<=1', 'spherical').kind).toBe('solid');
    expect(row('rho<=2, phi<=pi/4').kind).toBe('solid');
  });
  it('errors are explained', () => {
    expect(row('theta=1').error?.message).toMatch(/sistema di coordinate/);
    expect(row('rho<=1, 0<=theta<=pi').error?.message).toMatch(/θ nelle disequazioni/);
    expect(row('rho=phi+z').error?.message).toMatch(/non è una coordinata/);
    expect(row('rho=rho+1', 'cylindrical').error?.message).toMatch(/entrambi i lati/);
  });
  it('plain Cartesian and parametric rows are untouched', () => {
    expect(row('x^2+y^2=1').coords).toBe('cartesian');
    expect(row('(sin(phi)cos(theta), sin(phi)sin(theta), cos(phi))').kind).toBe(
      'parametric3d-surface',
    );
  });
});

// Expected values by hand: sphere 4πR², cylinder 2πRh, cone lateral πR²sinφ₀·(ρ_max²/R²…), ball 4πR³/3.
describe('the keypad tag wins over inference', () => {
  it('spherical tag with a Cartesian clause on z stays spherical', () => {
    const r = row('rho<=1, z>=0', 'spherical');
    expect(r.coords).toBe('spherical');
    expect(r.kind).toBe('solid');
  });
  it('polar tag with z is an explicit error', () => {
    expect(row('rho<=1, z>=0', 'polar').error?.message).toMatch(/polari non c/);
  });
  it('upper half ball ρ ≤ 1, z ≥ 0: volume 2π/3 (half of 4π/3)', () => {
    const g = geo('rho<=1, z>=0', 'spherical', 2, 56);
    const parts = g.meshes;
    const whole = {
      positions: parts[0]!.positions,
      normals: parts[0]!.normals,
      indices: Uint32Array.from(parts.flatMap((m) => [...m.indices])),
    };
    expect(meshTopology(whole).closed).toBe(true);
    expect(Math.abs(meshVolume(whole) / ((2 * PI) / 3) - 1)).toBeLessThan(0.02);
  });
});

describe('coordinate systems: geometry', () => {
  it('spherical ρ = 2: area 16π', () => {
    const g = geo('rho=2', 'spherical');
    expect(g.error).toBeUndefined();
    expect(Math.abs(meshArea(g.meshes[0]!) / (16 * PI) - 1)).toBeLessThan(0.01);
  });
  it('spherical ρ = 1 + cos φ (cardioid of revolution): area 32π/5 (from ∫ρ² sinφ √(1+…) )', () => {
    // surface of revolution of ρ = 1+cos φ: area = ∫0^π 2π ρ sinφ √(ρ²+ρ'²) dφ = 32π/5
    const g = geo('rho=1+cos(phi)');
    expect(Math.abs(meshArea(g.meshes[0]!) / ((32 * PI) / 5) - 1)).toBeLessThan(0.02);
  });
  it('cylindrical ρ = 1, 0 ≤ z ≤ 2: area 4π', () => {
    const g = geo('rho=1, 0<=z<=2', 'cylindrical');
    expect(g.error).toBeUndefined();
    expect(Math.abs(meshArea(g.meshes[0]!) / (4 * PI) - 1)).toBeLessThan(0.01);
  });
  it('cone φ = π/4, 0 ≤ ρ ≤ 2: lateral area π·R²·sinφ₀ = 2√2π', () => {
    const g = geo('phi=pi/4, 0<=rho<=2', 'spherical');
    expect(g.error).toBeUndefined();
    expect(Math.abs(meshArea(g.meshes[0]!) / (2 * Math.SQRT2 * PI) - 1)).toBeLessThan(0.01);
  });
  it('spherical solid ρ ≤ 1: volume 4π/3, closed', () => {
    const g = geo('rho<=1', 'spherical', 2, 56);
    expect(g.error).toBeUndefined();
    const parts = g.meshes;
    const whole = {
      positions: parts[0]!.positions,
      normals: parts[0]!.normals,
      indices: Uint32Array.from(parts.flatMap((m) => [...m.indices])),
    };
    expect(meshTopology(whole).closed).toBe(true);
    expect(Math.abs(meshVolume(whole) / ((4 * PI) / 3) - 1)).toBeLessThan(0.02);
  });
  it('cylindrical graph z = ρ (cone) is a surface', () => {
    const g = geo('z=rho, 0<=rho<=2');
    expect(g.error).toBeUndefined();
    expect(Math.abs(meshArea(g.meshes[0]!) / (Math.SQRT2 * PI * 4) - 1)).toBeLessThan(0.01);
  });
});
