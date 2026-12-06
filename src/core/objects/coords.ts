import { parseRow, symbolsOf, substitute, type Node } from '../expr';

/**
 * Curvilinear coordinates (course conventions, docs/01):
 *   polar       (ρ cosθ, ρ sinθ)
 *   cylindrical (ρ cosθ, ρ sinθ, z)
 *   spherical   (ρ cosθ sinφ, ρ sinθ sinφ, ρ cosφ),  φ ∈ [0, π] from the z axis
 *
 * A row written in these coordinates is rewritten *before* classification, so the rest of the
 * pipeline only ever sees Cartesian objects:
 *   • `V = f(others)` with V ∈ {ρ, θ, φ, z}  → parametric surface (the other coordinates are the
 *     parameters; in cylindrical coordinates the height parameter is renamed `u`, because `z` is a
 *     space variable);
 *   • any other relation using ρ or φ         → ρ and φ replaced by their Cartesian expressions.
 * ρ alone is ambiguous (a circle, a cylinder or a sphere): the user's chosen `tag` decides, and
 * without one the system is inferred from the variables present (φ ⇒ spherical, z ⇒ cylindrical)
 * and otherwise defaults to polar.
 */
export type CoordSystem = 'cartesian' | 'polar' | 'cylindrical' | 'spherical';

export interface CoordResult {
  clauses: Node[];
  system: CoordSystem;
  error?: string;
}

const P = (src: string): Node => {
  const r = parseRow(src);
  if (!r.ok) throw new Error(`coords template «${src}»: ${r.error.message}`);
  return r.value.clauses[0] as Node;
};

const SPH: Node[] = [P('rho*sin(phi)*cos(theta)'), P('rho*sin(phi)*sin(theta)'), P('rho*cos(phi)')];
const CYL: Node[] = [P('rho*cos(theta)'), P('rho*sin(theta)'), P('u')];

const COORDS: Record<'cylindrical' | 'spherical', readonly string[]> = {
  cylindrical: ['rho', 'theta', 'z'],
  spherical: ['rho', 'theta', 'phi'],
};
const NAMES: Record<string, string> = {
  rho: 'ρ',
  theta: 'θ',
  phi: 'φ',
  z: 'z',
  x: 'x',
  y: 'y',
};
const CURVILINEAR = ['rho', 'theta', 'phi'];

const usedVars = (...nodes: Node[]) => {
  const s = new Set<string>();
  for (const n of nodes) for (const v of symbolsOf(n).symbols) s.add(v);
  return s;
};

const sym = (name: string): Node => ({ type: 'Sym', name, span: [0, 0] });

export function applyCoordinates(clauses: Node[], tag?: CoordSystem): CoordResult {
  const same: CoordResult = { clauses, system: 'cartesian' };
  const main = clauses[0];
  if (!main || main.type !== 'Relation') return same;
  const all = usedVars(...clauses);
  const inMain = usedVars(main);
  const lhs = main.operands[0] as Node;
  const lhsName = lhs.type === 'Sym' ? lhs.name : undefined;
  // rows that mention neither ρ nor φ and are not `θ = …` / `z = f(ρ, θ)` are not curvilinear (`r = f(θ)` is polar as is)
  const curvilinearEq =
    lhsName === 'theta' || (lhsName === 'z' && (inMain.has('rho') || inMain.has('theta')));
  if (!inMain.has('rho') && !inMain.has('phi') && !curvilinearEq) return same;
  const T = tag === 'cylindrical' || tag === 'spherical' ? tag : undefined;

  // ---- equation V = f(...) ---------------------------------------------------------------------
  const L = main.operands[0] as Node;
  const isEq = main.ops.length === 1 && main.ops[0] === '=';
  if (isEq && L.type === 'Sym' && (CURVILINEAR.includes(L.name) || L.name === 'z')) {
    const R = main.operands[1] as Node;
    const rv = usedVars(R);
    const V = L.name;
    let system: 'cylindrical' | 'spherical' | 'polar' | null;
    // the system the user chose on the keypad wins over inference (z may then be a plain Cartesian clause)
    if (T && V !== 'z') system = T;
    else if (V === 'phi' || rv.has('phi')) system = 'spherical';
    else if (V === 'z') system = rv.has('rho') || rv.has('theta') ? 'cylindrical' : null;
    else if (rv.has('z')) system = 'cylindrical';
    else if (V === 'rho') system = 'polar';
    else
      return {
        clauses,
        system: 'cartesian',
        error: 'Indica il sistema di coordinate (cilindriche o sferiche) con la tastiera',
      };
    if (system === null) return same;
    if (system === 'polar') return { clauses, system: 'polar' };

    const allowed = COORDS[system];
    if (rv.has(V)) return { clauses, system, error: `«${NAMES[V]}» compare da entrambi i lati` };
    const stray = [...rv].find(
      (v) =>
        (CURVILINEAR.includes(v) || v === 'x' || v === 'y' || v === 'z') && !allowed.includes(v),
    );
    if (stray) {
      return {
        clauses,
        system,
        error: `«${NAMES[stray] ?? stray}» non è una coordinata ${system === 'spherical' ? 'sferica' : 'cilindrica'}`,
      };
    }
    const phi = system === 'spherical';
    // cylindrical height `z` becomes the parameter `u` everywhere (in f and in the range clauses)
    const rename = new Map<string, Node>(phi ? [] : [['z', sym('u')]]);
    const f = substitute(R, rename);
    const map = new Map<string, Node>([[V === 'z' ? 'u' : V, f]]);
    const tuple: Node = {
      type: 'Tuple',
      items: (phi ? SPH : CYL).map((n) => substitute(n, map)),
      span: main.span,
    };
    const rest = clauses.slice(1).map((c) => substitute(c, rename));
    return { clauses: [tuple, ...rest], system };
  }

  // ---- any other relation: Cartesian substitution -----------------------------------------------
  if (all.has('theta')) {
    return {
      clauses,
      system: 'cartesian',
      error: 'θ nelle disequazioni non è ancora supportato: usa x, y, z (o una forma ρ = f(θ, …))',
    };
  }
  if (tag === 'polar' && all.has('z')) {
    return {
      clauses,
      system: 'polar',
      error: 'In coordinate polari non c’è z: scegli la scheda cilindriche o sferiche',
    };
  }
  const system: 'polar' | 'cylindrical' | 'spherical' =
    T ?? (all.has('phi') ? 'spherical' : all.has('z') ? 'cylindrical' : 'polar');
  const planar = P('sqrt(x^2+y^2)');
  const rho = system === 'spherical' ? P('sqrt(x^2+y^2+z^2)') : planar;
  const map = new Map<string, Node>([['rho', rho]]);
  if (system === 'spherical') map.set('phi', P('atan2(sqrt(x^2+y^2), z)'));
  return { clauses: clauses.map((c) => substitute(c, map)), system };
}
