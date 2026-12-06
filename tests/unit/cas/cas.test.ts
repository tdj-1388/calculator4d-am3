import { describe, expect, it } from 'vitest';
import { evaluate, fromSympyStr, parseRow, type Node } from '@core/expr';
import { ESEMPI_CAS } from '../../../src/examples/cas';
import { cas, sy, syms } from './helpers';

// Pyodide + SymPy load once (a few seconds; wheels are cached in node_modules).
const T = 180_000;

/** Exact equality of two expressions written in our syntax, decided by SymPy. */
async function same(a: string, b: string, positive: string[] = []) {
  const r = await cas('equal', { a: sy(a).text, b: sy(b).text, symbols: syms(a, b), positive });
  return r;
}

describe('AST → SymPy → AST round trip (numeric agreement)', () => {
  const cases: [string, Record<string, number>][] = [
    ['x^2+2*x*sin(x)', { x: 0.7 }],
    ['e^(-x^2)+abs(x)', { x: -0.4 }],
    ['ln(x)+pi*e', { x: 2.5 }],
    ['cbrt(x)', { x: -8 }], // real cube root: -2
    ['x^(2/3)', { x: -8 }], // real root: 4 (principal root would be complex)
    ['x^(1/3)*y', { x: -27, y: 2 }],
    ['sqrt(1-x^2)', { x: 0.3 }],
    ['atan2(y,x)+asin(x)', { x: 0.5, y: 1.5 }],
    ['sec(x)+tanh(x)', { x: 0.9 }],
    ['1.5*x+1/4', { x: 3 }],
  ];
  it.each(cases)(
    '%s',
    async (src, env) => {
      const { text, symbols } = sy(src);
      const r = await cas('echo', { expr: text, symbols });
      const back = fromSympyStr(r.str);
      expect(back.ok, r.str).toBe(true);
      if (!back.ok) return;
      const orig = parseRow(src);
      if (!orig.ok) throw new Error('parse');
      const a = evaluate(orig.value.clauses[0] as Node, env);
      const b = evaluate(back.value, env);
      expect(b).toBeCloseTo(a, 9);
    },
    T,
  );
});

describe('exactness of literals', () => {
  it(
    '(-1)/(-2) is the exact rational 1/2, not a float',
    async () => {
      const r = await cas('echo', { expr: sy('(-1)/(-2)').text, symbols: [] });
      expect(r.str).toBe('1/2');
    },
    T,
  );
});

describe('API base', () => {
  it(
    'simplify, diff, series',
    async () => {
      expect(
        (await cas('simplify', { expr: sy('sin(x)^2+cos(x)^2').text, symbols: ['x'] })).str,
      ).toBe('1');
      expect((await same('x^3', 'x^3')).equal).toBe(true);
      const d = await cas('diff', { expr: sy('x^3*sin(x)').text, var: 'x', symbols: ['x'] });
      expect((await same(d.str.replace(/\*\*/g, '^'), '3*x^2*sin(x)+x^3*cos(x)')).equal).toBe(true);
      const s = await cas('series', {
        expr: sy('sin(x)').text,
        var: 'x',
        order: 6,
        symbols: ['x'],
      });
      expect((await same(s.str.replace(/\*\*/g, '^'), 'x-x^3/6+x^5/120')).equal).toBe(true);
    },
    T,
  );

  it(
    'solve and a not-closed-form integral is reported as an error, not invented',
    async () => {
      const sol = await cas('solve', { eqs: [sy('x^2-1').text], vars: ['x'], symbols: ['x'] });
      expect(sol.solutions.map((s) => s.x).sort()).toEqual(['-1', '1']);
      await expect(
        cas('integrate', {
          expr: sy('sin(x)/x^x').text,
          bounds: [['x', '1', '2']],
          symbols: ['x'],
        }),
      ).rejects.toThrow();
    },
    T,
  );

  it(
    'unknown operations and syntax errors never throw out of the engine',
    async () => {
      await expect(cas('echo', { expr: 'import os', symbols: [] })).rejects.toThrow(
        /SyntaxError|Error/,
      );
      await expect(cas('echo', { expr: '__import__("os")', symbols: [] })).rejects.toThrow();
    },
    T,
  );
});

// T7 (docs/06): oracle tests/golden/casi_verificati.py, same expected values.
describe('T7 — formule notevoli via CAS', () => {
  const pos = ['R', 'h', 'a'];
  const integral = (expr: string, bounds: string[][]) =>
    cas('integrate', {
      expr: sy(expr).text,
      bounds,
      symbols: [...syms(expr), ...pos],
      positive: pos,
    });

  it(
    '|det J| delle sferiche (convenzione del corso) = ρ² sin φ',
    async () => {
      const r = await cas('jacobian', {
        exprs: ['rho*cos(theta)*sin(phi)', 'rho*sin(theta)*sin(phi)', 'rho*cos(phi)'].map(
          (e) => sy(e).text,
        ),
        vars: ['rho', 'theta', 'phi'],
        symbols: ['rho', 'theta', 'phi'],
      });
      expect(r.rank).toBe(3);
      // oracle: det = −ρ² sin φ in the order (ρ, θ, φ); |det| = ρ² sin φ
      expect((await same(r.det!.str.replace(/\*\*/g, '^'), '-rho^2*sin(phi)')).equal).toBe(true);
    },
    T,
  );

  it(
    'area della sfera 4πR²',
    async () => {
      const r = await integral('R^2*sin(w)', [
        ['w', '0', 'pi'],
        ['u', '0', '2*pi'],
      ]);
      expect((await same(r.str.replace(/\*\*/g, '^'), '4*pi*R^2', pos)).equal).toBe(true);
    },
    T,
  );

  it(
    'volume della palla 4πR³/3',
    async () => {
      const r = await integral('r^2*sin(w)', [
        ['r', '0', 'R'],
        ['w', '0', 'pi'],
        ['u', '0', '2*pi'],
      ]);
      expect((await same(r.str.replace(/\*\*/g, '^'), '4/3*pi*R^3', pos)).equal).toBe(true);
    },
    T,
  );

  it(
    'area del toro 4π²Rh (integrale diretto = Guldino)',
    async () => {
      const r = await integral('h*(R+h*cos(w))', [
        ['w', '0', '2*pi'],
        ['u', '0', '2*pi'],
      ]);
      expect((await same(r.str.replace(/\*\*/g, '^'), '4*pi^2*R*h', pos)).equal).toBe(true);
    },
    T,
  );

  it(
    'area laterale del cono πR√(R²+h²)',
    async () => {
      const r = await integral('r*sqrt(1+h^2/R^2)', [
        ['r', '0', 'R'],
        ['u', '0', '2*pi'],
      ]);
      expect((await same(r.str.replace(/\*\*/g, '^'), 'pi*R*sqrt(R^2+h^2)', pos)).equal).toBe(true);
    },
    T,
  );

  it(
    'integrale gaussiano √π',
    async () => {
      const r = await cas('integrate', {
        expr: sy('e^(-x^2)').text,
        bounds: [['x', '-oo', 'oo']],
        symbols: ['x'],
      });
      expect(r.str).toBe('sqrt(pi)');
    },
    T,
  );

  it(
    'area della cardioide ρ = a(1+cosθ): 3πa²/2',
    async () => {
      const r = await integral('a^2*(1+cos(u))^2/2', [['u', '0', '2*pi']]);
      expect((await same(r.str.replace(/\*\*/g, '^'), '3/2*pi*a^2', pos)).equal).toBe(true);
    },
    T,
  );
});

describe('T8 — EDO lineari: e^{tA}', () => {
  it(
    'autovalori di [[0,-5],[1,4]] = 2 ± i',
    async () => {
      const r = await cas('matrixExp', {
        matrix: [
          ['0', '-5'],
          ['1', '4'],
        ].map((row) => row.map((x) => sy(x).text)),
        t: 't',
        symbols: ['t'],
      });
      expect(Object.keys(r.eigenvalues).sort()).toEqual(['2 + I', '2 - I']);
    },
    T,
  );
});

describe('libreria esempi del CAS: il risultato coincide con il valore atteso', () => {
  it.each(ESEMPI_CAS.map((e) => [e.titolo, e] as const))(
    '%s',
    async (_t, e) => {
      const symbols = syms(e.expr, e.var);
      const text = sy(e.expr).text;
      const r =
        e.op === 'integrate'
          ? await cas('integrate', {
              expr: text,
              bounds: [
                e.lo !== undefined
                  ? [
                      e.var,
                      e.lo === '-oo' ? '-oo' : sy(e.lo).text,
                      e.hi === 'oo' ? 'oo' : sy(e.hi!).text,
                    ]
                  : [e.var],
              ],
              symbols,
            })
          : e.op === 'diff'
            ? await cas('diff', { expr: text, var: e.var, symbols })
            : await cas('series', { expr: text, var: e.var, order: 6, symbols });
      expect((await same(r.str.replace(/\*\*/g, '^'), e.atteso)).equal).toBe(true);
    },
    T,
  );
});
