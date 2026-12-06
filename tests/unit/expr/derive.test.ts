import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  compileScalar,
  compileVector,
  derivative,
  gradient,
  jacobian,
  parseRow,
  print,
  type Node,
} from '@core/expr';

interface Fixture {
  expr: string;
  vars: string[];
  point: Record<string, number>;
  value: number;
  grad: number[];
}

const fixtures: Fixture[] = JSON.parse(
  readFileSync(new URL('../../golden/derivate_attesi.json', import.meta.url), 'utf8'),
);

function parseNode(src: string): Node {
  const r = parseRow(src);
  if (!r.ok) throw new Error(`${src}: ${r.error.message}`);
  return r.value.clauses[0] as Node;
}
const relErr = (a: number, b: number) => Math.abs(a - b) / Math.max(1, Math.abs(b));

describe('oracolo SymPy (tests/golden/derivate.py)', () => {
  it('ha abbastanza casi', () => {
    expect(fixtures.length).toBeGreaterThanOrEqual(30);
  });

  it.each(fixtures.map((f) => [`${f.expr} @ ${JSON.stringify(f.point)}`, f] as const))(
    '%s',
    (_name, f) => {
      const node = parseNode(f.expr);
      const spec = { vars: f.vars, params: [] as string[] };
      const pt = f.vars.map((v) => f.point[v] as number);

      // valore
      const fv = compileScalar(node, spec);
      if (!fv.ok) throw new Error(fv.error.message);
      expect(relErr(fv.value(pt, []), f.value)).toBeLessThan(1e-12);

      // gradiente simbolico vs SymPy (min/max non sono derivabili simbolicamente: errore dichiarato)
      const g = gradient(node, f.vars);
      if (/\b(min|max)\(/.test(f.expr)) {
        expect(g.ok).toBe(false);
        return;
      }
      if (!g.ok) throw new Error(g.error.message);
      const gv = compileVector(g.value, spec);
      if (!gv.ok) throw new Error(gv.error.message);
      const out = new Float64Array(f.vars.length);
      gv.value(pt, [], out);
      f.grad.forEach((expected, i) => {
        expect(relErr(out[i] as number, expected)).toBeLessThan(1e-11);
      });

      // differenze finite centrali (controllo indipendente dal simbolico)
      const h = 1e-6;
      f.vars.forEach((_v, i) => {
        const up = pt.slice();
        const dn = pt.slice();
        up[i] = (pt[i] as number) + h;
        dn[i] = (pt[i] as number) - h;
        const fd = (fv.value(up, []) - fv.value(dn, [])) / (2 * h);
        expect(relErr(out[i] as number, fd)).toBeLessThan(1e-6);
      });
    },
  );
});

describe('calcoli a mano', () => {
  const d1 = (src: string, v: string, at: Record<string, number>): number => {
    const r = derivative(parseNode(src), v);
    if (!r.ok) throw new Error(r.error.message);
    const names = Object.keys(at);
    const c = compileScalar(r.value, { vars: names, params: [] });
    if (!c.ok) throw new Error(c.error.message);
    return c.value(
      names.map((k) => at[k] as number),
      [],
    );
  };

  it('d/dx x^(1/3) in x=-8 vale 1/12 (radice reale: (1/3)·(-8)^(-2/3) = (1/3)(1/4))', () => {
    expect(d1('x^(1/3)', 'x', { x: -8 })).toBeCloseTo(1 / 12, 12);
  });
  it('d/dx x^(2/3) in x=-8 vale (2/3)(-8)^(-1/3) = -1/3', () => {
    expect(d1('x^(2/3)', 'x', { x: -8 })).toBeCloseTo(-1 / 3, 12);
  });
  it('d/dx x^x in x=1 vale 1 (x^x(ln x + 1))', () => {
    expect(d1('x^x', 'x', { x: 1 })).toBeCloseTo(1, 12);
  });
  it('d/dx x^x in x=2 vale 4(ln2+1)', () => {
    expect(d1('x^x', 'x', { x: 2 })).toBeCloseTo(4 * (Math.log(2) + 1), 12);
  });
  it('derivata rispetto a una variabile da cui non dipende vale 0', () => {
    expect(d1('x^2+3', 'y', { x: 1, y: 1 })).toBe(0);
  });
  it('i parametri sono costanti: d/dx (a x^2) = 2 a x', () => {
    const r = derivative(parseNode('a*x^2'), 'x');
    if (!r.ok) throw new Error(r.error.message);
    const c = compileScalar(r.value, { vars: ['x'], params: ['a'] });
    if (!c.ok) throw new Error(c.error.message);
    expect(c.value([3], [2])).toBe(12);
  });
});

describe('semplificazione e forma', () => {
  const show = (src: string, v: string) => {
    const r = derivative(parseNode(src), v);
    if (!r.ok) throw new Error(r.error.message);
    return print(r.value);
  };
  it.each([
    ['x^2', 'x', '2*x'],
    ['x^3', 'x', '3*x^2'],
    ['3*x', 'x', '3'],
    ['x+5', 'x', '1'],
    ['y', 'x', '0'],
    ['sin(x)', 'x', 'cos(x)'],
    ['exp(x)', 'x', 'exp(x)'],
    ['ln(x)', 'x', '1/x'],
  ])('d/d%2$s %1$s = %3$s', (src, v, out) => {
    expect(show(src, v)).toBe(out);
  });
});

describe('gradiente e jacobiana', () => {
  it('gradiente di x^2+y^2 è (2x, 2y)', () => {
    const g = gradient(parseNode('x^2+y^2'), ['x', 'y']);
    if (!g.ok) throw new Error(g.error.message);
    expect(g.value.map(print)).toEqual(['2*x', '2*y']);
  });
  it('jacobiana di (x^2 y, x+y) = [[2xy, x^2],[1, 1]]', () => {
    const j = jacobian([parseNode('x^2*y'), parseNode('x+y')], ['x', 'y']);
    if (!j.ok) throw new Error(j.error.message);
    const flat = j.value.flat();
    const c = compileVector(flat, { vars: ['x', 'y'], params: [] });
    if (!c.ok) throw new Error(c.error.message);
    const out = new Float64Array(4);
    c.value([2, 3], [], out);
    expect([...out]).toEqual([12, 4, 1, 1]);
  });
  it('funzione non derivabile: errore chiaro, non eccezione', () => {
    const r = derivative(parseNode('min(x,2)'), 'x');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.message).toMatch(/min/);
  });
});

describe('print preserva il valore anche per AST costruiti (F4/F5 dipenderanno da questo)', () => {
  it('literal negativo: (-2)^2 stampa con parentesi', async () => {
    const { num, sym, pow, mul, sub } = await import('../../../src/core/expr/build');
    const e = pow(num(-2), num(2));
    const r = parseRow(print(e));
    if (!r.ok) throw new Error(r.error.message);
    expect(print(e)).toBe('(-2)^2');
    expect(compileScalar(r.value.clauses[0] as Node, { vars: [], params: [] })).toMatchObject({
      ok: true,
    });
    expect(print(mul(sym('x'), num(-2)))).toBe('x*(-2)');
    expect(print(sub(sym('x'), num(-2)))).toBe('x-(-2)');
  });

  it.each(fixtures.filter((f) => !/\b(min|max)\(/.test(f.expr)).map((f) => [f.expr, f] as const))(
    'gradiente di %s: print → parse → compila → stesso valore',
    (_n, f) => {
      const g = gradient(parseNode(f.expr), f.vars);
      if (!g.ok) throw new Error(g.error.message);
      const spec = { vars: f.vars, params: [] as string[] };
      const pt = f.vars.map((v) => f.point[v] as number);
      g.value.forEach((node) => {
        const direct = compileScalar(node, spec);
        const re = parseRow(print(node));
        if (!re.ok || !direct.ok) throw new Error(`reparse di «${print(node)}» fallito`);
        const viaText = compileScalar(re.value.clauses[0] as Node, spec);
        if (!viaText.ok) throw new Error(viaText.error.message);
        const a = direct.value(pt, []);
        const b = viaText.value(pt, []);
        expect(Math.abs(a - b)).toBeLessThanOrEqual(1e-12 * Math.max(1, Math.abs(a)));
      });
    },
  );
});

describe('caso d’oro T1 (docs/06, appello 24/01/2025): tangente alla curva polare', () => {
  it('γ(θ) = ρ(θ)(cosθ, sinθ), ρ = 3 − 2 sin 2θ: in θ=π/2 punto (0,3), direzione (−3,4)', () => {
    // valori attesi dall'oracolo SymPy tests/golden/casi_verificati.py
    const gold = JSON.parse(
      readFileSync(new URL('../../golden/casi_attesi.json', import.meta.url), 'utf8'),
    ) as { caso: string; valore: string }[];
    expect(gold.find((c) => c.caso === 'T1 tangente: punto')?.valore).toBe('Matrix([[0], [3]])');
    expect(gold.find((c) => c.caso === 'T1 tangente: direzione')?.valore).toBe(
      'Matrix([[-3], [4]])',
    );

    const comps = ['(3-2sin(2theta))cos(theta)', '(3-2sin(2theta))sin(theta)'].map(parseNode);
    const spec = { vars: ['theta'], params: [] as string[] };
    const at = Math.PI / 2;
    const P = compileVector(comps, spec);
    const dd = comps.map((c) => {
      const r = derivative(c, 'theta');
      if (!r.ok) throw new Error(r.error.message);
      return r.value;
    });
    const V = compileVector(dd, spec);
    if (!P.ok || !V.ok) throw new Error('compile');
    const p = new Float64Array(2);
    const v = new Float64Array(2);
    P.value([at], [], p);
    V.value([at], [], v);
    expect(p[0]).toBeCloseTo(0, 12);
    expect(p[1]).toBeCloseTo(3, 12);
    expect(v[0]).toBeCloseTo(-3, 12);
    expect(v[1]).toBeCloseTo(4, 12);
  });
});
