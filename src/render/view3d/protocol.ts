import type { Box3 } from '@core/geometry';
import type { FnDef } from '@core/expr';
import type { RowKind } from '@core/objects';
import type { SceneRow } from '../view2d/protocol';

export interface SceneRequest3 {
  seq: number;
  rows: SceneRow[];
  defs: [string, FnDef][];
  paramNames: string[];
  paramValues: number[];
  /** World box to cover (surfaces, implicit surfaces and solids are clipped/sampled inside it). */
  box: Box3;
  /** Grid resolution for implicit surfaces and solids (cells per axis). */
  quality: number;
}

export interface MeshData {
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
  /** Solid boundary component: index of the constraint g_i ≤ 0 (undefined for plain surfaces). */
  constraint?: number;
}

export interface ArrowField {
  /** Arrow origins (xyz), unit directions (xyz) and magnitudes. */
  origins: Float32Array;
  dirs: Float32Array;
  mags: Float32Array;
}

export interface RowGeometry3 {
  id: string;
  kind: RowKind;
  meshes: MeshData[];
  curves: Float64Array[];
  points: [number, number, number][];
  arrows?: ArrowField;
  /** Constraint texts of a solid, in the order of `MeshData.constraint` (for the legend). */
  constraints?: string[];
  error?: string;
  ms: number;
}

export interface SceneResult3 {
  seq: number;
  box: Box3;
  geometry: RowGeometry3[];
  ms: number;
}

/** ArrayBuffers to transfer. Deduplicated: the components of a solid share one vertex buffer. */
export function transferList3(res: SceneResult3): ArrayBuffer[] {
  const out = new Set<ArrayBuffer>();
  for (const g of res.geometry) {
    for (const m of g.meshes) {
      out.add(m.positions.buffer as ArrayBuffer);
      out.add(m.normals.buffer as ArrayBuffer);
      out.add(m.indices.buffer as ArrayBuffer);
    }
    for (const c of g.curves) out.add(c.buffer as ArrayBuffer);
    if (g.arrows) {
      out.add(g.arrows.origins.buffer as ArrayBuffer);
      out.add(g.arrows.dirs.buffer as ArrayBuffer);
      out.add(g.arrows.mags.buffer as ArrayBuffer);
    }
  }
  return [...out];
}
