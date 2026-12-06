import { applyCoordinates, type CoordSystem } from './coords';
import {
  BUILTIN_FUNCTIONS,
  CONSTANTS,
  RESERVED_VARS,
  collectUserFunctions,
  inlineCalls,
  InlineError,
  parseRow,
  symbolsOf,
  type FnDef,
  type Node,
  type ParseError,
  type Row,
  type Span,
} from '../expr';
import type { RowKind } from './kinds';

export interface RowInput {
  id: string;
  source: string;
  /** Coordinate system chosen on the keypad (disambiguates `rho = 2`: circle, cylinder or sphere). */
  coords?: CoordSystem;
}

/** Interval constraint on a variable from clauses like `0<=t<=4pi`, `x>=0`. */
export interface Range {
  variable: string;
  lo?: Node;
  hi?: Node;
  loStrict: boolean;
  hiStrict: boolean;
}

export interface AnalyzedRow {
  id: string;
  /** Coordinate system the row is written in (`cartesian` unless it uses ρ, θ, φ as coordinates). */
  coords: CoordSystem;
  source: string;
  parsed: Row | null;
  kind: RowKind;
  error?: { message: string; span: Span };
  /** Name this row defines (param, point, field, named curve, function), if any. */
  defines?: string;
  /** For `f(x,y)=…` or `g=x^2+y`: parameters and body, ready for inlining. */
  fnDef?: FnDef;
  /** Reserved variables used (x,y,z,t,u,v,theta,rho,phi,T), in canonical order. */
  vars: string[];
  /** Symbols not defined by any row: candidates for automatic sliders. */
  freeParams: string[];
  /** Ids of the rows this one depends on. */
  dependsOnRows: string[];
  /** Domain constraints from the remaining clauses. */
  ranges: Range[];
}

export interface Analysis {
  rows: AnalyzedRow[];
  /** Ids of valid rows in dependency order (definitions before uses). */
  order: string[];
  /** Union of unresolved free symbols over valid rows: sliders to offer. */
  autoSliders: string[];
}

const VAR_ORDER = ['x', 'y', 'z', 't', 'u', 'v', 'theta', 'rho', 'phi', 'T'];
const SPACE = new Set(['x', 'y', 'z']);

interface Cls {
  kind: RowKind;
  defines?: string;
  fnDef?: FnDef;
  /** Symbols that are not "uses": the defined name, bound parameters, ODE unknowns. */
  bound: Set<string>;
  error?: string;
}

const fail = (error: string): Cls => ({ kind: 'invalid', bound: new Set(), error });

const varsIn = (...nodes: Node[]): Set<string> => {
  const out = new Set<string>();
  for (const n of nodes) for (const s of symbolsOf(n).symbols) if (RESERVED_VARS.has(s)) out.add(s);
  return out;
};
const sortVars = (vs: Iterable<string>): string[] =>
  [...vs].sort((a, b) => VAR_ORDER.indexOf(a) - VAR_ORDER.indexOf(b));
const isSym = (n: Node, name?: string): n is Extract<Node, { type: 'Sym' }> =>
  n.type === 'Sym' && (name === undefined || n.name === name);

function derivBases(n: Node, into = new Set<string>()): Set<string> {
  if (n.type === 'Derivative') into.add(n.base);
  else if (n.type === 'Tuple' || n.type === 'System') n.items.forEach((i) => derivBases(i, into));
  else if (n.type === 'Relation') n.operands.forEach((i) => derivBases(i, into));
  else if (n.type === 'BinOp') {
    derivBases(n.left, into);
    derivBases(n.right, into);
  } else if (n.type === 'UnOp') derivBases(n.arg, into);
  else if (n.type === 'Call') n.args.forEach((i) => derivBases(i, into));
  return into;
}

/** Kind of a tuple value (anonymous or the right-hand side of `Name=(…)`). */
function tupleKind(t: Extract<Node, { type: 'Tuple' }>): RowKind | { error: string } {
  const vs = varsIn(t);
  const n = t.items.length;
  if (n < 2 || n > 3) return { error: 'Una tupla ha 2 o 3 componenti' };
  if (vs.size === 0) return 'point';
  if ([...vs].some((v) => SPACE.has(v))) {
    if (n === 2)
      return vs.has('z') ? { error: 'Un campo piano non può dipendere da z' } : 'field2d';
    if (n === 3) return 'field3d';
    return { error: 'Un campo vettoriale ha 2 o 3 componenti' };
  }
  const pv = [...vs].filter((v) => v !== 'T');
  if (pv.length === 0) return 'point'; // depends only on global time T: animated point
  if (n === 2)
    return pv.length <= 1 ? 'parametric2d' : { error: 'Curva piana con troppi parametri' };
  if (n === 3) {
    if (pv.length === 1) return 'parametric3d-curve';
    if (pv.length === 2) return 'parametric3d-surface';
    return { error: 'Troppi parametri: una curva ne ha 1, una superficie 2' };
  }
  return { error: 'Una tupla ha 2 o 3 componenti' };
}

function classify(clauses: Node[]): Cls {
  const main = clauses[0] as Node;
  const allVars = varsIn(...clauses);

  if (main.type === 'System') {
    if (!main.items.every((i) => i.type === 'Relation')) {
      return fail('Un sistema contiene solo equazioni, ad esempio {g=2xy+z, h=yz-z^2}');
    }
    return { kind: 'manifold', bound: new Set() };
  }

  if (main.type === 'Relation') {
    const inequality = main.ops.some((o) => o !== '=');
    if (inequality) {
      if (![...allVars].some((v) => SPACE.has(v)))
        return fail('La disequazione non contiene x, y, z');
      return { kind: allVars.has('z') ? 'solid' : 'region2d', bound: new Set() };
    }
    if (main.operands.length !== 2) return fail('Catena di uguaglianze non supportata');
    return classifyEquation(main.operands[0] as Node, main.operands[1] as Node, allVars);
  }

  if (main.type === 'Tuple') {
    const k = tupleKind(main);
    return typeof k === 'string' ? { kind: k, bound: new Set() } : fail(k.error);
  }

  // anonymous scalar expression
  const vs = varsIn(main);
  if (vs.size === 0) return fail('Espressione costante senza nome: scrivi ad esempio a=…');
  return { kind: 'function', bound: new Set(), fnDef: { params: sortVars(vs), body: main } };
}

function classifyEquation(L: Node, R: Node, allVars: Set<string>): Cls {
  // f(x,y)=…  (user function definition)
  if (L.type === 'Call' && !BUILTIN_FUNCTIONS.has(L.fn)) {
    const names = L.args.map((a) => (isSym(a) ? a.name : undefined));
    if (names.some((n) => n === undefined) || new Set(names).size !== names.length) {
      return fail('Gli argomenti di una funzione devono essere nomi distinti, ad esempio f(x,y)');
    }
    const params = names as string[];
    const bound = new Set(params);
    // gamma(t)=(cos t, sin t, t) is a curve, F(x,y,z)=(y,-x,0) a field: only scalar bodies are functions
    if (R.type === 'Tuple') {
      const k = tupleKind(R);
      return typeof k === 'string'
        ? { kind: k, defines: L.fn, fnDef: { params, body: R }, bound }
        : fail(k.error);
    }
    return { kind: 'function', defines: L.fn, fnDef: { params, body: R }, bound };
  }
  // y'=…  /  (x',y')=…
  if (L.type === 'Derivative') return { kind: 'ode-scalar', bound: derivBases(L) };
  if (L.type === 'Tuple' && L.items.length > 0 && L.items.every((i) => i.type === 'Derivative')) {
    if (R.type !== 'Tuple' || R.items.length !== L.items.length) {
      return fail('Un sistema di EDO richiede lo stesso numero di componenti a destra');
    }
    return { kind: 'ode-system', bound: derivBases(L) };
  }
  // r = … (polar)
  if ((isSym(L, 'r') || isSym(L, 'rho')) && !symbolsOf(R).symbols.has(L.name)) {
    return { kind: 'polar', bound: new Set(L.name === 'r' ? ['r'] : []) };
  }
  // y=f(x), x=g(y), z=f(x,y)
  if (isSym(L) && SPACE.has(L.name)) {
    const rv = varsIn(R);
    // the global time T may appear in any object
    const ok = (allowed: string[]) => [...rv].every((v) => v === 'T' || allowed.includes(v));
    if (L.name === 'y' && ok(['x'])) return { kind: 'graph2d', bound: new Set() };
    if (L.name === 'x' && ok(['y'])) return { kind: 'graph2d', bound: new Set() };
    if (L.name === 'z' && ok(['x', 'y'])) return { kind: 'graph3d', bound: new Set() };
  }
  // Name = …  (definition of a named object)
  if (isSym(L) && !SPACE.has(L.name)) {
    if (CONSTANTS.has(L.name)) return fail(`«${L.name}» è una costante riservata`);
    if (RESERVED_VARS.has(L.name)) return fail(`«${L.name}» è una variabile riservata`);
    const bound = new Set([L.name]);
    if (R.type === 'Tuple') {
      const k = tupleKind(R);
      return typeof k === 'string' ? { kind: k, defines: L.name, bound } : fail(k.error);
    }
    const rv = varsIn(R);
    if (rv.size === 0) return { kind: 'param', defines: L.name, bound };
    return {
      kind: 'function',
      defines: L.name,
      fnDef: { params: sortVars(rv), body: R, asSymbol: true },
      bound,
    };
  }
  // implicit equation F(x,y)=G or F(x,y,z)=G
  if (![...allVars].some((v) => SPACE.has(v)))
    return fail("L'equazione non contiene variabili x, y, z");
  return { kind: allVars.has('z') ? 'implicit3d' : 'implicit2d', bound: new Set() };
}

/** Ranges from clauses like `0<=t<=4pi`, `t>=0`, `1>=x`. */
export function extractRanges(clauses: readonly Node[]): Range[] {
  const out: Range[] = [];
  const strict = (op: string) => op === '<' || op === '>';
  for (const c of clauses) {
    if (c.type !== 'Relation' || c.ops.some((o) => o === '=')) continue;
    const { ops, operands } = c;
    if (
      operands.length === 3 &&
      isSym(operands[1] as Node) &&
      ops[0] === ops[1] &&
      ops[0] !== '='
    ) {
      const asc = ops[0] === '<' || ops[0] === '<=';
      const [a, m, b] = operands as [Node, Extract<Node, { type: 'Sym' }>, Node];
      out.push(
        asc
          ? {
              variable: m.name,
              lo: a,
              hi: b,
              loStrict: strict(ops[0] as string),
              hiStrict: strict(ops[1] as string),
            }
          : {
              variable: m.name,
              lo: b,
              hi: a,
              loStrict: strict(ops[1] as string),
              hiStrict: strict(ops[0] as string),
            },
      );
    } else if (operands.length === 2) {
      const [a, b] = operands as [Node, Node];
      const op = ops[0] as string;
      const lower = op === '>' || op === '>=';
      if (isSym(a)) {
        out.push(
          lower
            ? { variable: a.name, lo: b, loStrict: strict(op), hiStrict: false }
            : { variable: a.name, hi: b, loStrict: false, hiStrict: strict(op) },
        );
      } else if (isSym(b)) {
        out.push(
          lower
            ? { variable: b.name, hi: a, loStrict: false, hiStrict: strict(op) }
            : { variable: b.name, lo: a, loStrict: strict(op), hiStrict: false },
        );
      }
    }
  }
  return out;
}

function symbolsUsed(clauses: Node[], bound: Set<string>) {
  const names = new Set<string>();
  const fns = new Set<string>();
  for (const c of clauses) {
    const u = symbolsOf(c);
    u.symbols.forEach((s) => names.add(s));
    u.functions.forEach((f) => fns.add(f));
  }
  const uses = [...names].filter((s) => !bound.has(s) && !RESERVED_VARS.has(s));
  return { uses, fns: [...fns].filter((f) => !bound.has(f)) };
}

const EXPANDABLE = new Set<RowKind>([
  'graph2d',
  'graph3d',
  'implicit2d',
  'implicit3d',
  'region2d',
  'solid',
]);

/**
 * A row that uses a named scalar (`g=2xy+z`, then `z=g+1`) must be classified after expansion:
 * `z=g+1` looks like a graph but is the implicit surface z=2xy+z+1.
 */
function reclassifyExpanded(rows: AnalyzedRow[], byId: Map<string, AnalyzedRow>) {
  const defs = new Map<string, FnDef>();
  for (const r of rows)
    if (r.defines && r.fnDef && r.kind !== 'invalid') defs.set(r.defines, r.fnDef);
  for (const r of rows) {
    if (!EXPANDABLE.has(r.kind) || !r.parsed || r.defines) continue;
    const usesSymbolDef = r.dependsOnRows.some((id) => byId.get(id)?.fnDef?.asSymbol);
    if (!usesSymbolDef) continue;
    try {
      const expanded = r.parsed.clauses.map((c) => inlineCalls(c, defs));
      const cls = classify(expanded);
      if (cls.kind === 'invalid') continue;
      r.kind = cls.kind;
      r.vars = sortVars(varsIn(...expanded));
    } catch (e) {
      if (!(e instanceof InlineError)) throw e;
      r.kind = 'invalid';
      r.error = { message: e.message, span: r.parsed.clauses[0]!.span };
    }
  }
}

/** Analyzes the whole list: parse, infer kinds, resolve dependencies, detect errors and cycles. */
export function analyzeRows(inputs: readonly RowInput[]): Analysis {
  const ctx = { functions: collectUserFunctions(inputs.map((r) => r.source)) };
  const rows: AnalyzedRow[] = [];
  const bounds = new Map<string, Set<string>>();

  for (const inp of inputs) {
    const base: AnalyzedRow = {
      id: inp.id,
      source: inp.source,
      parsed: null,
      coords: 'cartesian',
      kind: 'empty',
      vars: [],
      freeParams: [],
      dependsOnRows: [],
      ranges: [],
    };
    try {
      const r = parseRow(inp.source, ctx);
      if (!r.ok) {
        const e: ParseError = r.error;
        rows.push({ ...base, kind: 'invalid', error: e });
        continue;
      }
      if (r.value.clauses.length === 0) {
        base.parsed = r.value;
        rows.push(base);
        continue;
      }
      // rows written in ρ, θ, φ are rewritten to Cartesian/parametric form before classification
      const co = applyCoordinates(r.value.clauses, inp.coords);
      base.parsed = { ...r.value, clauses: co.clauses };
      if (co.error) {
        rows.push({
          ...base,
          coords: co.system,
          kind: 'invalid',
          error: { message: co.error, span: r.value.clauses[0]!.span },
        });
        continue;
      }
      const cls = classify(co.clauses);
      const vars = sortVars(varsIn(...co.clauses));
      const row: AnalyzedRow = {
        ...base,
        coords: cls.kind === 'polar' ? 'polar' : co.system,
        kind: cls.kind,
        vars,
      };
      if (cls.error) row.error = { message: cls.error, span: r.value.clauses[0]!.span };
      if (cls.defines) row.defines = cls.defines;
      if (cls.fnDef) row.fnDef = cls.fnDef;
      row.ranges = extractRanges(co.clauses.slice(1));
      bounds.set(inp.id, cls.bound);
      rows.push(row);
    } catch (e) {
      // an unexpected failure on one row must not take the whole list down
      rows.push({
        ...base,
        kind: 'invalid',
        error: { message: `Errore interno: ${(e as Error).message}`, span: [0, inp.source.length] },
      });
    }
  }

  // duplicate definitions: the first definer wins
  const definer = new Map<string, AnalyzedRow>();
  for (const row of rows) {
    if (!row.defines || row.kind === 'invalid') continue;
    const prev = definer.get(row.defines);
    const main = row.parsed?.clauses[0];
    if (
      prev &&
      row.kind === 'function' &&
      main?.type === 'Relation' &&
      main.operands[0]?.type === 'Call'
    ) {
      // `f(x,y)=1` after `f` is defined: a level set of f, i.e. an implicit equation (Dini, curve di livello)
      const hasSpace = row.vars.some((v) => SPACE.has(v));
      delete row.defines;
      delete row.fnDef;
      if (hasSpace) row.kind = row.vars.includes('z') ? 'implicit3d' : 'implicit2d';
      else {
        row.kind = 'invalid';
        row.error = { message: "L'equazione non contiene variabili x, y, z", span: main.span };
      }
    } else if (prev) {
      row.error = {
        message: `«${row.defines}» è già definito in un'altra riga`,
        span: row.parsed?.clauses[0]?.span ?? [0, row.source.length],
      };
      row.kind = 'invalid';
      delete row.defines;
    } else definer.set(row.defines, row);
  }

  // dependencies and free parameters
  for (const row of rows) {
    if (row.kind === 'invalid' || !row.parsed || row.parsed.clauses.length === 0) continue;
    const bound = bounds.get(row.id) ?? new Set<string>();
    // the defined name is bound for fn definitions' params only; for self-reference we want a cycle
    const bd = new Set(bound);
    if (row.defines) bd.delete(row.defines);
    // in a definition (`a=…`, `f(x)=…`) the left-hand side is the defined name, not a use
    const [first, ...others] = row.parsed.clauses as [Node, ...Node[]];
    const nodes =
      row.defines && first.type === 'Relation'
        ? [first.operands[1] as Node, ...others]
        : [first, ...others];
    const { uses, fns } = symbolsUsed(nodes, bd);
    const deps = new Set<string>();
    for (const name of [...uses, ...fns]) {
      const d = definer.get(name);
      if (d) deps.add(d.id);
      else if (uses.includes(name)) row.freeParams.push(name);
    }
    row.dependsOnRows = [...deps];
  }

  // cycles (including self-reference) and topological order
  const byId = new Map(rows.map((r) => [r.id, r]));
  const state = new Map<string, 0 | 1 | 2>();
  const order: string[] = [];
  const name = (r: AnalyzedRow) => r.defines ?? r.id;
  const visit = (r: AnalyzedRow, path: AnalyzedRow[]) => {
    if (state.get(r.id) === 2) return;
    if (state.get(r.id) === 1) {
      const cyc = [...path.slice(path.findIndex((p) => p.id === r.id)), r];
      const msg = `Dipendenza circolare: ${cyc.map(name).join(' → ')}`;
      for (const c of cyc) {
        c.kind = 'invalid';
        c.error = { message: msg, span: c.parsed?.clauses[0]?.span ?? [0, c.source.length] };
      }
      return;
    }
    state.set(r.id, 1);
    for (const id of r.dependsOnRows) {
      const d = byId.get(id);
      if (d) visit(d, [...path, r]);
    }
    state.set(r.id, 2);
    order.push(r.id);
  };
  for (const r of rows) if (r.kind !== 'invalid' && r.kind !== 'empty') visit(r, []);

  reclassifyExpanded(rows, byId);

  const valid = new Set(
    rows.filter((r) => r.kind !== 'invalid' && r.kind !== 'empty').map((r) => r.id),
  );
  const autoSliders: string[] = [];
  for (const r of rows) {
    if (!valid.has(r.id)) continue;
    for (const p of r.freeParams) if (!autoSliders.includes(p)) autoSliders.push(p);
  }
  return { rows, order: order.filter((id) => valid.has(id)), autoSliders };
}
