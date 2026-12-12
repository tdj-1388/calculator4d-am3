import {
  fitBox,
  marchTets,
  parametricSurface,
  sampleCurve3,
  solidMesh,
  type Box3,
  type Scalar3,
} from '@core/geometry';
import { print } from '@core/expr';
import type { Node } from '@core/expr';
import type { SceneRow } from '../view2d/protocol';
import {
  atoms,
  compile,
  constValue,
  fn1,
  rangeFor,
  RowError,
  sub,
  type CompileCtx,
} from '../common/compileCtx';
import type { ArrowField, MeshData, RowGeometry3, SceneRequest3, SceneResult3 } from './protocol';

const TWO_PI = 2 * Math.PI;

interface Ctx3 extends CompileCtx {
  box: Box3;
  quality: number;
}

function fn3(n: Node, c: CompileCtx, vars: string[] = ['x', 'y', 'z']): Scalar3 {
  const f = compile(n, vars, c);
  const v = [0, 0, 0];
  return (x, y, z) => {
    v[0] = x;
    v[1] = y;
    v[2] = z;
    return f(v, c.paramValues);
  };
}

function relation(row: SceneRow): { L: Node; R: Node } {
  const m = row.clauses[0] as Node;
  if (m.type !== 'Relation' || m.operands.length !== 2) throw new RowError('Equazione non valida');
  return { L: m.operands[0] as Node, R: m.operands[1] as Node };
}

function tupleOf(row: SceneRow, size: number | number[]): Node[] {
  const m = row.clauses[0] as Node;
  const t = m.type === 'Relation' ? (m.operands[1] as Node) : m;
  const sizes = Array.isArray(size) ? size : [size];
  if (t.type !== 'Tuple' || !sizes.includes(t.items.length))
    throw new RowError(`Servono ${sizes.join(' o ')} componenti`);
  return t.items;
}

const PARAM_ORDER = ['t', 'u', 'v', 'theta', 'rho', 'phi'];
/** Default parameter interval; φ is measured from the z axis (course convention), so φ ∈ [0, π]. */
function defaultRange(name: string): [number, number] {
  if (name === 'theta') return [0, TWO_PI];
  if (name === 'phi') return [0, Math.PI];
  return [-5, 5];
}
function paramsOf(row: SceneRow): string[] {
  return PARAM_ORDER.filter((p) => row.vars.includes(p));
}

function graphSurface(
  f: (x: number, y: number) => number,
  c: Ctx3,
  ranges: SceneRow['ranges'],
): MeshData {
  const { lo, hi } = c.box;
  const rx = rangeFor(ranges, 'x', [lo[0], hi[0]], c);
  const ry = rangeFor(ranges, 'y', [lo[1], hi[1]], c);
  const n = Math.max(40, Math.min(160, c.quality * 2));
  const m = parametricSurface(
    (x, y, o) => {
      const z = f(x, y);
      o[0] = x;
      o[1] = y;
      // cells far outside the box are dropped (asymptotes); the straight cut at the box is done by clipping planes
      o[2] = Math.abs(z) <= 5 * Math.max(hi[2], -lo[2]) ? z : NaN;
    },
    rx,
    ry,
    n,
    n,
  );
  return m;
}

function numericGradient(f: Scalar3, c: Ctx3) {
  const h = (c.box.hi[0] - c.box.lo[0]) * 1e-4;
  return (x: number, y: number, z: number, out: number[]) => {
    out[0] = (f(x + h, y, z) - f(x - h, y, z)) / (2 * h);
    out[1] = (f(x, y + h, z) - f(x, y - h, z)) / (2 * h);
    out[2] = (f(x, y, z + h) - f(x, y, z - h)) / (2 * h);
    const l = Math.hypot(out[0], out[1], out[2]) || 1;
    out[0] /= l;
    out[1] /= l;
    out[2] /= l;
  };
}

function arrows(
  F: (x: number, y: number, z: number, o: number[]) => void,
  c: Ctx3,
  planar: boolean,
): ArrowField {
  const { lo, hi } = c.box;
  const nx = planar ? 15 : 7;
  const nz = planar ? 1 : 7;
  const o: number[] = [];
  const O: number[] = [];
  const D: number[] = [];
  const M: number[] = [];
  const v = [0, 0, 0];
  for (let k = 0; k < nz; k++) {
    for (let j = 0; j < nx; j++) {
      for (let i = 0; i < nx; i++) {
        const x = lo[0] + ((i + 0.5) / nx) * (hi[0] - lo[0]);
        const y = lo[1] + ((j + 0.5) / nx) * (hi[1] - lo[1]);
        const z = planar ? 0 : lo[2] + ((k + 0.5) / nz) * (hi[2] - lo[2]);
        F(x, y, z, v);
        const m = Math.hypot(v[0]!, v[1]!, v[2]!);
        if (!Number.isFinite(m) || m === 0) continue;
        O.push(x, y, z);
        D.push(v[0]! / m, v[1]! / m, v[2]! / m);
        M.push(m);
      }
    }
  }
  void o;
  return { origins: Float32Array.from(O), dirs: Float32Array.from(D), mags: Float32Array.from(M) };
}

function buildRow(row: SceneRow, c: Ctx3): RowGeometry3 {
  const g: RowGeometry3 = { id: row.id, kind: row.kind, meshes: [], curves: [], points: [], ms: 0 };
  const t0 = performance.now();
  try {
    switch (row.kind) {
      case 'graph3d': {
        const { L, R } = relation(row);
        if (L.type !== 'Sym' || L.name !== 'z')
          throw new RowError('Grafico 3D: scrivere z = f(x, y)');
        const f = fn3(R, c);
        g.meshes.push(graphSurface((x, y) => f(x, y, 0), c, row.ranges));
        break;
      }
      case 'function': {
        const names = (row.fnDef?.params ?? []).filter((p) => p !== 'T');
        if (names.length === 2 && row.fnDef) {
          const f = compile(row.fnDef.body, names, c);
          const v = [0, 0];
          g.meshes.push(
            graphSurface(
              (x, y) => {
                v[0] = x;
                v[1] = y;
                return f(v, c.paramValues);
              },
              c,
              row.ranges,
            ),
          );
        }
        break;
      }
      case 'implicit3d': {
        const { L, R } = relation(row);
        const H = fn3(sub(L, R), c);
        const n = c.quality;
        // user ranges (`-4<=z<=4`) cut the surface exactly there: they shrink the sampled box
        const lim = (name: string, i: number): [number, number] =>
          rangeFor(row.ranges, name, [c.box.lo[i] as number, c.box.hi[i] as number], c);
        const [x0, x1] = lim('x', 0);
        const [y0, y1] = lim('y', 1);
        const [z0, z1] = lim('z', 2);
        if (!(x1 > x0 && y1 > y0 && z1 > z0)) throw new RowError('Intervalli vuoti');
        const ranged: Box3 = { lo: [x0, y0, z0], hi: [x1, y1, z1] };
        // Sign changes only: the zero set must be inside the box. Tight box → full resolution on the object.
        const box = fitBox(H, ranged) ?? ranged;
        const m = marchTets(H, box, [n, n, n], { normal: numericGradient(H, c) });
        g.meshes.push({ positions: m.positions, normals: m.normals, indices: m.indices });
        break;
      }
      case 'solid': {
        const list = atoms(row.clauses);
        if (list.length === 0) throw new RowError('Nessuna disequazione');
        const gs: Scalar3[] = list.map(({ d, op }) => {
          const f = fn3(d, c);
          return op === '<' || op === '<=' ? f : (x, y, z) => -f(x, y, z);
        });
        const SYMBOL = { '<': '<', '<=': '≤', '>': '>', '>=': '≥' } as const;
        // the inequalities as the user wrote them (`x ≥ 0`, `z ≤ 1-x^2`), not lhs−rhs ⋈ 0
        g.constraints = list.map(({ l, r, op }) => `${print(l)} ${SYMBOL[op]} ${print(r)}`);
        const n = c.quality;
        const F: Scalar3 = (x, y, z) => Math.max(...gs.map((g) => g(x, y, z)));
        const box = fitBox(F, c.box) ?? c.box;
        const s = solidMesh(gs, box, [n, n, n]);
        for (const comp of s.components)
          g.meshes.push({ ...comp.mesh, constraint: comp.constraint });
        break;
      }
      case 'parametric3d-surface': {
        const items = tupleOf(row, 3);
        const ps = paramsOf(row);
        if (ps.length < 2) throw new RowError('Servono due parametri (u, v, …)');
        const [pu, pv] = ps as [string, string];
        const F = items.map((it) => compile(it, [pu, pv], c));
        const v = [0, 0];
        const ru = rangeFor(row.ranges, pu, defaultRange(pu), c, 'default');
        const rv = rangeFor(row.ranges, pv, defaultRange(pv), c, 'default');
        g.meshes.push(
          parametricSurface(
            (u, w, o) => {
              v[0] = u;
              v[1] = w;
              o[0] = (F[0] as (a: number[], b: number[]) => number)(v, c.paramValues);
              o[1] = (F[1] as (a: number[], b: number[]) => number)(v, c.paramValues);
              o[2] = (F[2] as (a: number[], b: number[]) => number)(v, c.paramValues);
            },
            ru,
            rv,
            Math.max(24, c.quality * 2),
            Math.max(24, c.quality * 2),
          ),
        );
        break;
      }
      case 'parametric3d-curve': {
        const items = tupleOf(row, 3);
        const ps = paramsOf(row);
        const p = ps[0];
        if (!p) throw new RowError('Manca il parametro (t, …)');
        const F = items.map((it) => fn1(it, p, c));
        const [a, b] = rangeFor(row.ranges, p, defaultRange(p), c, 'default');
        g.curves = sampleCurve3(
          (t, o) => {
            o[0] = (F[0] as (t: number) => number)(t);
            o[1] = (F[1] as (t: number) => number)(t);
            o[2] = (F[2] as (t: number) => number)(t);
          },
          a,
          b,
          1500,
        );
        break;
      }
      case 'field3d':
      case 'field2d': {
        const planar = row.kind === 'field2d';
        const items = tupleOf(row, planar ? 2 : 3);
        const F = items.map((it) => fn3(it, c));
        g.arrows = arrows(
          (x, y, z, o) => {
            o[0] = (F[0] as Scalar3)(x, y, z);
            o[1] = (F[1] as Scalar3)(x, y, z);
            o[2] = F[2] ? (F[2] as Scalar3)(x, y, z) : 0;
          },
          c,
          planar,
        );
        break;
      }
      case 'point': {
        const items = tupleOf(row, [2, 3]);
        const xyz = items.map((it) => constValue(it, c));
        if (xyz.every(Number.isFinite)) g.points = [[xyz[0]!, xyz[1]!, xyz[2] ?? 0]];
        break;
      }
      default:
        break; // 2D-only or not yet drawable
    }
  } catch (e) {
    g.error = e instanceof RowError ? e.message : `Errore di calcolo: ${(e as Error).message}`;
  }
  g.ms = performance.now() - t0;
  return g;
}

/** Pure 3D scene builder: runs in the worker in the app and in Node in tests. */
export function buildScene3(req: SceneRequest3): SceneResult3 {
  const t0 = performance.now();
  const ctx: Ctx3 = {
    defs: new Map(req.defs),
    paramNames: req.paramNames,
    paramValues: req.paramValues,
    box: req.box,
    quality: req.quality,
  };
  const geometry = req.rows.map((r) => buildRow(r, ctx));
  return { seq: req.seq, box: req.box, geometry, ms: performance.now() - t0 };
}
