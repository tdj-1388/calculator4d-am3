import type { FnDef, Node } from '@core/expr';
import type { Bounds } from '@core/geometry';
import type { Range, RowKind } from '@core/objects';

/** A drawable row: plain, structured-clone-safe data (ASTs are JSON). */
export interface SceneRow {
  id: string;
  kind: RowKind;
  clauses: Node[];
  fnDef?: FnDef;
  defines?: string;
  ranges: Range[];
  vars: string[];
}

export interface SceneRequest {
  /** Sequence number: replies older than the latest request are dropped. */
  seq: number;
  rows: SceneRow[];
  /** User function/symbol definitions, for inlining. */
  defs: [string, FnDef][];
  /** Named parameter values; `T` (global time) is always included. */
  paramNames: string[];
  paramValues: number[];
  /** World rectangle to cover (already padded beyond the visible area). */
  bounds: Bounds;
  /** Pixels per world unit: sets the sampling tolerance. */
  sx: number;
  sy: number;
}

export interface LevelCurve {
  value: number;
  polylines: Float64Array[];
  /** Level through a critical point of f. */
  critical: boolean;
}

export interface RegionMask {
  bounds: Bounds;
  nx: number;
  ny: number;
  /** Row-major, j=0 at ymin; 1 where all constraints hold. */
  mask: Uint8Array;
}

export interface RowGeometry {
  id: string;
  kind: RowKind;
  polylines: Float64Array[];
  levels: LevelCurve[];
  /** Singular points of an implicit curve / critical points of a function of two variables. */
  singular: [number, number][];
  points: [number, number][];
  /** Point can be dragged (all coordinates are numeric literals). */
  draggable: boolean;
  label?: string;
  region?: RegionMask;
  /** Boundary curves of a region, one entry per constraint. */
  boundaries: { polylines: Float64Array[]; strict: boolean }[];
  error?: string;
  ms: number;
}

export interface SceneResult {
  seq: number;
  bounds: Bounds;
  sx: number;
  sy: number;
  geometry: RowGeometry[];
  ms: number;
}

/** ArrayBuffers of a result, to transfer (not copy) from the worker. */
export function transferList(res: SceneResult): ArrayBuffer[] {
  const out: ArrayBuffer[] = [];
  for (const g of res.geometry) {
    for (const p of g.polylines) out.push(p.buffer as ArrayBuffer);
    for (const l of g.levels) for (const p of l.polylines) out.push(p.buffer as ArrayBuffer);
    for (const b of g.boundaries) for (const p of b.polylines) out.push(p.buffer as ArrayBuffer);
    if (g.region) out.push(g.region.mask.buffer as ArrayBuffer);
  }
  return out;
}
