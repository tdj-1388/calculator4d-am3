import {
  compileScalar,
  constFold,
  derivative,
  inlineCalls,
  substitute,
  type FnDef,
  type Node,
  type ScalarFn,
} from '@core/expr';
import {
  findCriticalPoints,
  marchImplicit,
  niceLevels,
  samplePolylines,
  type Bounds,
  type CriticalFns,
  type Scalar2,
} from '@core/geometry';
import type { Range } from '@core/objects';
import type {
  LevelCurve,
  RegionMask,
  RowGeometry,
  SceneRequest,
  SceneResult,
  SceneRow,
} from './protocol';

class RowError extends Error {}

interface Ctx {
  defs: Map<string, FnDef>;
  paramNames: string[];
  paramValues: number[];
  bounds: Bounds;
  sx: number;
  sy: number;
  /** chord tolerance (world units) ≈ 0.35 px */
  tol: number;
  jump: number;
}

const TWO_PI = 2 * Math.PI;
const dummy = [0, 0] as const;
const sym = (name: string): Node => ({ type: 'Sym', name, span: dummy });
const sub = (a: Node, b: Node): Node => ({
  type: 'BinOp',
  op: '-',
  left: a,
  right: b,
  span: dummy,
});

function inline(n: Node, c: Ctx): Node {
  try {
    return inlineCalls(n, c.defs);
  } catch (e) {
    throw new RowError((e as Error).message);
  }
}

function compile(n: Node, vars: string[], c: Ctx): ScalarFn {
  const r = compileScalar(inline(n, c), { vars, params: c.paramNames });
  if (!r.ok) throw new RowError(r.error.message);
  return r.value;
}

/** (x,y) ↦ number with the row's parameters bound. */
function fn2(n: Node, c: Ctx, vars: [string, string] = ['x', 'y']): Scalar2 {
  const f = compile(n, vars, c);
  const v = [0, 0];
  return (x, y) => {
    v[0] = x;
    v[1] = y;
    return f(v, c.paramValues);
  };
}

function fn1(n: Node, name: string, c: Ctx): (t: number) => number {
  const f = compile(n, [name], c);
  const v = [0];
  return (t) => {
    v[0] = t;
    return f(v, c.paramValues);
  };
}

function constValue(n: Node, c: Ctx): number {
  try {
    return fn1(n, '_', c)(0);
  } catch {
    return NaN;
  }
}

/** f, ∇f and Hessian of an (x,y) expression: symbolic when possible, finite differences otherwise. */
function criticalFns(n: Node, c: Ctx): CriticalFns {
  const f = fn2(n, c);
  const expanded = inline(n, c);
  const d = (node: Node, v: string): Node | null => {
    const r = derivative(node, v);
    return r.ok ? r.value : null;
  };
  const fxN = d(expanded, 'x');
  const fyN = d(expanded, 'y');
  const second = fxN && fyN ? [d(fxN, 'x'), d(fxN, 'y'), d(fyN, 'y')] : [];
  if (fxN && fyN && second.every((s) => s !== null)) {
    return {
      f,
      fx: fn2(fxN, c),
      fy: fn2(fyN, c),
      fxx: fn2(second[0] as Node, c),
      fxy: fn2(second[1] as Node, c),
      fyy: fn2(second[2] as Node, c),
    };
  }
  const hh = (x: number) => 1e-5 * (1 + Math.abs(x));
  const fx: Scalar2 = (x, y) => (f(x + hh(x), y) - f(x - hh(x), y)) / (2 * hh(x));
  const fy: Scalar2 = (x, y) => (f(x, y + hh(y)) - f(x, y - hh(y))) / (2 * hh(y));
  return {
    f,
    fx,
    fy,
    fxx: (x, y) => (fx(x + hh(x), y) - fx(x - hh(x), y)) / (2 * hh(x)),
    fxy: (x, y) => (fx(x, y + hh(y)) - fx(x, y - hh(y))) / (2 * hh(y)),
    fyy: (x, y) => (fy(x, y + hh(y)) - fy(x, y - hh(y))) / (2 * hh(y)),
  };
}

function relationOf(row: SceneRow): { L: Node; R: Node } {
  const m = row.clauses[0] as Node;
  if (m.type !== 'Relation' || m.operands.length !== 2) throw new RowError('Equazione non valida');
  return { L: m.operands[0] as Node, R: m.operands[1] as Node };
}

/** Parameter interval from the row's range clauses, intersected with `def`. */
function rangeFor(ranges: Range[], name: string, def: [number, number], c: Ctx): [number, number] {
  let [lo, hi] = def;
  for (const r of ranges) {
    if (r.variable !== name) continue;
    if (r.lo) {
      const v = constValue(r.lo, c);
      if (Number.isFinite(v)) lo = Math.max(lo, v);
    }
    if (r.hi) {
      const v = constValue(r.hi, c);
      if (Number.isFinite(v)) hi = Math.min(hi, v);
    }
  }
  return [lo, hi];
}

function empty(row: SceneRow): RowGeometry {
  return {
    id: row.id,
    kind: row.kind,
    polylines: [],
    levels: [],
    singular: [],
    points: [],
    draggable: false,
    boundaries: [],
    ms: 0,
  };
}

function curve(
  fn: (t: number, out: Float64Array) => void,
  t0: number,
  t1: number,
  c: Ctx,
  initial = 400,
): Float64Array[] {
  if (!(t1 > t0)) return [];
  return samplePolylines(fn, t0, t1, { tol: c.tol, jump: c.jump, initial });
}

function graph(row: SceneRow, g: RowGeometry, c: Ctx) {
  const { L, R } = relationOf(row);
  if (L.type !== 'Sym' || (L.name !== 'y' && L.name !== 'x'))
    throw new RowError('Grafico non riconosciuto');
  const indep = L.name === 'y' ? 'x' : 'y';
  const f = fn1(R, indep, c);
  const b = c.bounds;
  const [t0, t1] = rangeFor(
    row.ranges,
    indep,
    indep === 'x' ? [b.xmin, b.xmax] : [b.ymin, b.ymax],
    c,
  );
  g.polylines = curve(
    indep === 'x'
      ? (t, o) => {
          o[0] = t;
          o[1] = f(t);
        }
      : (t, o) => {
          o[0] = f(t);
          o[1] = t;
        },
    t0,
    t1,
    c,
  );
}

function implicit(row: SceneRow, g: RowGeometry, c: Ctx) {
  const { L, R } = relationOf(row);
  const H = sub(L, R);
  g.polylines = marchImplicit(fn2(H, c), c.bounds).polylines;
  g.singular = findCriticalPoints(criticalFns(H, c), c.bounds, { level: 0 }).map((p) => [p.x, p.y]);
}

function parametric(row: SceneRow, g: RowGeometry, c: Ctx) {
  const m = row.clauses[0] as Node;
  const tuple = m.type === 'Relation' ? (m.operands[1] as Node) : m;
  if (tuple.type !== 'Tuple' || tuple.items.length !== 2)
    throw new RowError('Curva piana: servono 2 componenti');
  const vars = row.vars.filter((v) => !['x', 'y', 'z', 'T'].includes(v));
  const v = vars[0];
  if (!v) throw new RowError('Manca il parametro (t, u, …)');
  const X = fn1(tuple.items[0] as Node, v, c);
  const Y = fn1(tuple.items[1] as Node, v, c);
  const [t0, t1] = rangeFor(
    row.ranges,
    v,
    ['theta', 'phi', 'rho'].includes(v) ? [0, TWO_PI] : [-10, 10],
    c,
  );
  g.polylines = curve(
    (t, o) => {
      o[0] = X(t);
      o[1] = Y(t);
    },
    t0,
    t1,
    c,
  );
}

function polar(row: SceneRow, g: RowGeometry, c: Ctx) {
  const { R } = relationOf(row);
  const v = row.vars.find((x) => !['x', 'y', 'z', 'T'].includes(x)) ?? 'theta';
  const r = fn1(R, v, c);
  const [t0, t1] = rangeFor(row.ranges, v, [0, TWO_PI], c);
  g.polylines = curve(
    (t, o) => {
      const rr = r(t);
      o[0] = rr * Math.cos(t);
      o[1] = rr * Math.sin(t);
    },
    t0,
    t1,
    c,
  );
}

function point(row: SceneRow, g: RowGeometry, c: Ctx) {
  const m = row.clauses[0] as Node;
  const tuple = m.type === 'Relation' ? (m.operands[1] as Node) : m;
  if (tuple.type !== 'Tuple' || tuple.items.length < 2) throw new RowError('Punto non valido');
  const [a, b] = tuple.items as [Node, Node];
  const x = constValue(a, c);
  const y = constValue(b, c);
  if (Number.isFinite(x) && Number.isFinite(y)) g.points = [[x, y]];
  g.draggable =
    tuple.items.length === 2 && constFold(a) !== undefined && constFold(b) !== undefined;
  if (row.defines) g.label = row.defines;
}

function levelCurves(row: SceneRow, g: RowGeometry, c: Ctx) {
  const def = row.fnDef;
  if (!def) return;
  const names = def.params.filter((p) => p !== 'T');
  const [px, py] = names as [string, string];
  // body expressed in (x,y)
  const body = substitute(
    def.body,
    new Map([
      [px, sym('x')],
      [py, sym('y')],
    ]),
  );
  const crit = criticalFns(body, c);
  const f = crit.f;
  const b = c.bounds;
  // robust value range from a coarse grid (2%–98% quantiles)
  const N = 40;
  const vals: number[] = [];
  for (let j = 0; j <= N; j++)
    for (let i = 0; i <= N; i++) {
      const v = f(b.xmin + ((b.xmax - b.xmin) * i) / N, b.ymin + ((b.ymax - b.ymin) * j) / N);
      if (Number.isFinite(v)) vals.push(v);
    }
  if (vals.length < 4) return;
  vals.sort((p, q) => p - q);
  const lo = vals[Math.floor(0.02 * (vals.length - 1))] as number;
  const hi = vals[Math.ceil(0.98 * (vals.length - 1))] as number;
  const nice = niceLevels(lo, hi, 9);
  const criticals = findCriticalPoints(crit, b).slice(0, 8);
  g.singular = criticals.map((p) => [p.x, p.y]);
  const step = nice.length > 1 ? (nice[1] as number) - (nice[0] as number) : 1;
  const all: { value: number; critical: boolean }[] = nice
    .filter((v) => !criticals.some((p) => Math.abs(p.value - v) < step * 1e-6))
    .map((value) => ({ value, critical: false }));
  for (const p of criticals) all.push({ value: p.value, critical: true });
  const seen: number[] = [];
  for (const { value, critical } of all.sort((p, q) => p.value - q.value)) {
    if (seen.some((s) => Math.abs(s - value) < 1e-12 * (1 + Math.abs(value)))) continue;
    seen.push(value);
    const lc: LevelCurve = {
      value,
      critical,
      polylines: marchImplicit((x, y) => f(x, y) - value, b, { baseCells: 48, maxDepth: 2 })
        .polylines,
    };
    g.levels.push(lc);
  }
}

/** Atomic comparisons of a (possibly chained) relation as `d ⋈ 0` with d = lhs − rhs. */
function atoms(clauses: Node[]): { d: Node; op: '<' | '<=' | '>' | '>=' }[] {
  const out: { d: Node; op: '<' | '<=' | '>' | '>=' }[] = [];
  for (const cl of clauses) {
    if (cl.type !== 'Relation') continue;
    cl.ops.forEach((op, i) => {
      if (op !== '=') out.push({ d: sub(cl.operands[i] as Node, cl.operands[i + 1] as Node), op });
    });
  }
  return out;
}

function region(row: SceneRow, g: RowGeometry, c: Ctx) {
  const list = atoms(row.clauses);
  if (list.length === 0) throw new RowError('Nessuna disequazione');
  const fns = list.map((a) => ({ f: fn2(a.d, c), op: a.op, d: a.d }));
  const b = c.bounds;
  const nx = Math.max(1, Math.min(500, Math.ceil(((b.xmax - b.xmin) * c.sx) / 3)));
  const ny = Math.max(1, Math.min(500, Math.ceil(((b.ymax - b.ymin) * c.sy) / 3)));
  const mask = new Uint8Array(nx * ny);
  for (let j = 0; j < ny; j++) {
    const y = b.ymin + ((j + 0.5) * (b.ymax - b.ymin)) / ny;
    for (let i = 0; i < nx; i++) {
      const x = b.xmin + ((i + 0.5) * (b.xmax - b.xmin)) / nx;
      let ok = 1;
      for (const { f, op } of fns) {
        const v = f(x, y);
        if (!(op === '<' ? v < 0 : op === '<=' ? v <= 0 : op === '>' ? v > 0 : v >= 0)) {
          ok = 0;
          break;
        }
      }
      mask[j * nx + i] = ok;
    }
  }
  const r: RegionMask = { bounds: { ...b }, nx, ny, mask };
  g.region = r;
  g.boundaries = fns.map(({ f, op }) => ({
    polylines: marchImplicit(f, b, { baseCells: 48, maxDepth: 2 }).polylines,
    strict: op === '<' || op === '>',
  }));
}

function buildRow(row: SceneRow, c: Ctx): RowGeometry {
  const g = empty(row);
  const t0 = performance.now();
  try {
    switch (row.kind) {
      case 'graph2d':
        graph(row, g, c);
        break;
      case 'implicit2d':
        implicit(row, g, c);
        break;
      case 'parametric2d':
        parametric(row, g, c);
        break;
      case 'polar':
        polar(row, g, c);
        break;
      case 'point':
        point(row, g, c);
        break;
      case 'region2d':
        region(row, g, c);
        break;
      case 'function': {
        const names = (row.fnDef?.params ?? []).filter((p) => p !== 'T');
        if (names.length === 1 && row.fnDef) {
          const f = fn1(row.fnDef.body, names[0] as string, c);
          const b = c.bounds;
          g.polylines = curve(
            (t, o) => {
              o[0] = t;
              o[1] = f(t);
            },
            b.xmin,
            b.xmax,
            c,
          );
        } else if (names.length === 2) levelCurves(row, g, c);
        break;
      }
      default:
        break; // not drawable in the 2D view (3D kinds, fields, ODEs…)
    }
  } catch (e) {
    g.error = e instanceof RowError ? e.message : `Errore di calcolo: ${(e as Error).message}`;
  }
  g.ms = performance.now() - t0;
  return g;
}

/**
 * Builds the world-space geometry for every visible row. Pure: it runs in the geometry worker in the
 * app and directly in Node in tests.
 */
export function buildScene(req: SceneRequest): SceneResult {
  const t0 = performance.now();
  const b = req.bounds;
  const ctx: Ctx = {
    defs: new Map(req.defs),
    paramNames: req.paramNames,
    paramValues: req.paramValues,
    bounds: b,
    sx: req.sx,
    sy: req.sy,
    tol: 0.35 / Math.max(req.sx, req.sy),
    jump: 3 * Math.max(b.xmax - b.xmin, b.ymax - b.ymin),
  };
  const geometry = req.rows.map((r) => buildRow(r, ctx));
  return { seq: req.seq, bounds: b, sx: req.sx, sy: req.sy, geometry, ms: performance.now() - t0 };
}
