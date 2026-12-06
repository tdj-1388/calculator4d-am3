import { describe, expect, it } from 'vitest';
import {
  collectUserFunctions,
  compileScalar,
  compileVector,
  evaluate,
  inlineCalls,
  parseRow,
  rationalize,
  symbolsOf,
  type FnDef,
  type Node,
} from '@core/expr';

function node(src: string, fns: string[] = []): Node {
  const r = parseRow(src, { functions: new Set([...collectUserFunctions([src]), ...fns]) });
  if (!r.ok) throw new Error(r.error.message);
  return r.value.clauses[0] as Node;
}
const ev = (src: string, env: Record<string, number> = {}) => evaluate(node(src), env);

describe('valori numerici (calcolati a mano)', () => {
  it.each([
    ['1+2*3', {}, 7],
    ['2^10', {}, 1024],
    ['-x^2', { x: 3 }, -9],
    ['(-x)^2', { x: 3 }, 9],
    ['2^-1', {}, 0.5],
    ['x^2^3', { x: 2 }, 256],
    ['8/4/2', {}, 1],
    ['sqrt(16)+abs(-3)', {}, 7],
    ['sin(pi/2)', {}, 1],
    ['cos(0)+exp(0)+ln(1)', {}, 2],
    ['log(e)', {}, 1],
    ['atan2(1,1)', {}, Math.PI / 4],
    ['min(2,3)+max(2,3)', {}, 5],
    ['sign(-4)', {}, -1],
    ['cot(pi/4)', {}, 1],
    ['sec(0)+csc(pi/2)', {}, 2],
    ['arctan(1)', {}, Math.PI / 4],
    ['4pi', {}, 4 * Math.PI],
    ['x^2+y^2', { x: 3, y: 4 }, 25],
    ['2xy+z', { x: 1, y: 2, z: 3 }, 7],
    ['sin^2 x+cos^2 x', { x: 0.7 }, 1],
  ])('%s', (src, env, expected) => {
    expect(ev(src, env)).toBeCloseTo(expected, 12);
  });
});

describe('semantica reale', () => {
  it('x^(1/3) e x^(2/3) con base negativa (radice reale)', () => {
    expect(ev('x^(1/3)', { x: -8 })).toBeCloseTo(-2, 12); // (-2)^3 = -8
    expect(ev('x^(2/3)', { x: -8 })).toBeCloseTo(4, 12); // (-2)^2 = 4
    expect(ev('x^(-1/3)', { x: -8 })).toBeCloseTo(-0.5, 12);
    expect(ev('x^(1/3)', { x: 27 })).toBeCloseTo(3, 12);
  });
  it('esponenti non razionali / denominatore pari: NaN per base negativa', () => {
    expect(ev('x^(1/2)', { x: -4 })).toBeNaN();
    expect(ev('x^pi', { x: -1 })).toBeNaN();
  });
  it('esponente intero con base negativa', () => {
    expect(ev('x^3', { x: -2 })).toBe(-8);
    expect(ev('x^-2', { x: -2 })).toBe(0.25);
  });
  it('fuori dominio: NaN o infinito, mai eccezioni', () => {
    expect(ev('sqrt(x)', { x: -1 })).toBeNaN();
    expect(ev('ln(x)', { x: -1 })).toBeNaN();
    expect(ev('asin(x)', { x: 2 })).toBeNaN();
    expect(ev('1/x', { x: 0 })).toBe(Infinity);
    expect(ev('0/x', { x: 0 })).toBeNaN();
  });
  it('rationalize', () => {
    expect(rationalize(1 / 3)).toEqual([1, 3]);
    expect(rationalize(-2 / 3)).toEqual([-2, 3]);
    expect(rationalize(0.5)).toEqual([1, 2]);
    expect(rationalize(Math.PI)).toBeUndefined();
  });
});

describe('API di compilazione (vars + params)', () => {
  it('scalare con variabili e parametri', () => {
    const r = compileScalar(node('a*x^2+b'), { vars: ['x'], params: ['a', 'b'] });
    if (!r.ok) throw new Error(r.error.message);
    expect(r.value([3], [2, 1])).toBe(19);
    expect(r.value([0], [2, 1])).toBe(1);
  });
  it('vettoriale scrive nel buffer senza allocare', () => {
    const r = compileVector([node('cos(t)'), node('sin(t)'), node('t')], {
      vars: ['t'],
      params: [],
    });
    if (!r.ok) throw new Error(r.error.message);
    const out = new Float64Array(3);
    r.value([Math.PI / 2], [], out);
    expect(out[0]).toBeCloseTo(0, 12);
    expect(out[1]).toBeCloseTo(1, 12);
    expect(out[2]).toBeCloseTo(Math.PI / 2, 12);
  });
  it('funzioni utente espanse (inline)', () => {
    const f = node('f(x,y)=x^2+y^2');
    if (f.type !== 'Relation') throw new Error('rel');
    const defs = new Map<string, FnDef>([
      ['f', { params: ['x', 'y'], body: f.operands[1] as Node }],
    ]);
    const g = inlineCalls(node('f(a,2)+1', ['f']), defs);
    expect(evaluate(g, { a: 3 })).toBe(14);
    expect(evaluate(node('f(1,2)*f(2,1)', ['f']), {}, defs)).toBe(25);
  });
});

describe('errori di compilazione', () => {
  const spec = { vars: ['x'], params: [] };
  it.each([
    ['y+1', /Simbolo sconosciuto «y»/],
    ['foo(x)', /Funzione sconosciuta|Simbolo/],
    ['sin(x,2)', /richiede 1/],
    ['(x,x)', /tupla/],
    ["x'", /derivate/i],
    ['x<1', /relazione/],
  ])('%s', (src, re) => {
    const n = node(src);
    const r = compileScalar(n, spec);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.message).toMatch(re);
  });
  it('funzione utente con arità sbagliata', () => {
    const defs = new Map<string, FnDef>([['f', { params: ['x'], body: node('x+1') }]]);
    const r = compileScalar(inlineCalls_safe('f(1)', defs), { vars: [], params: [] });
    expect(r.ok).toBe(true);
    expect(() => inlineCalls(node('f(1,2)', ['f']), defs)).toThrow(/richiede 1/);
  });
});

function inlineCalls_safe(src: string, defs: Map<string, FnDef>): Node {
  const ctx = { functions: new Set(defs.keys()) };
  const r = parseRow(src, ctx);
  if (!r.ok) throw new Error(r.error.message);
  return inlineCalls(r.value.clauses[0] as Node, defs);
}

describe('sicurezza del codegen', () => {
  it('il testo utente non diventa mai un identificatore JS', () => {
    // nomi che sarebbero pericolosi come identificatori JS: restano simboli, errore pulito
    for (const s of ['constructor', 'process', 'alert']) {
      const r = parseRow(s);
      expect(r.ok).toBe(true);
    }
    const r = compileScalar(node('alert'), { vars: [], params: [] });
    expect(r.ok).toBe(false);
  });
  it('variabile chiamata come proprietà di Object non è risolta', () => {
    const r = compileScalar(node('t'), { vars: ['constructor'], params: [] });
    expect(r.ok).toBe(false);
  });
});

describe('simboli liberi', () => {
  it('symbolsOf', () => {
    const s = symbolsOf(node('a*sin(x)+f(y,2)+pi+e', ['f']));
    expect([...s.symbols].sort()).toEqual(['a', 'x', 'y']);
    expect([...s.functions]).toEqual(['f']);
  });
  it('derivate: la base è un simbolo', () => {
    expect([...symbolsOf(node("y'=t*y")).symbols].sort()).toEqual(['t', 'y']);
  });
});
